'use strict';

/**
 * Service de l'assistant IA.
 *
 * Le guide est PERSONNALISÉ : avant chaque appel au modèle, on construit un
 * contexte à partir de l'utilisateur connecté (nom, rôle, direction, service)
 * et de ses dernières actions du journal. Le contexte est stocké avec la
 * conversation pour l'audit.
 *
 * Le service ne fait AUCUN appel réseau à l'import : la clé et le client
 * Anthropic sont résolus à la première utilisation. Sans clé, la route de
 * chat répond 503 avec un message explicite au lieu de faire tomber Strapi.
 */

const Anthropic = require('@anthropic-ai/sdk');
const { getRoleCode } = require('../../../utils/roleGuard');

const CONVERSATION_UID = 'api::assistant.assistant-conversation';
const MESSAGE_UID = 'api::assistant.assistant-message';
const USER_UID = 'plugin::users-permissions.user';
const MOUVEMENT_UID = 'api::mouvement.mouvement';
const JOURNAL_ACTION_UID = 'api::journal-action.journal-action';
const ACTION_AIDE_UID = 'api::assistant.action-aide';

// Nombre de messages d'historique envoyés au modèle (fenêtre glissante).
const HISTORIQUE_MAX = 20;
// Nombre d'actions du journal injectées dans le contexte.
const ACTIONS_MAX = 10;

const ROLE_LABELS = {
  demandeur: 'Demandeur',
  depositaire: 'Dépositaire',
  magasinier: 'Magasinier',
  logistique: 'Chef logistique',
  comptable: 'Comptable',
  admin: 'Administrateur',
  authenticated: 'Utilisateur connecté',
};

/**
 * Actions autorisées par rôle. Cette liste est injectée dans le prompt pour
 * que le guide ne propose JAMAIS une action hors périmètre.
 */
const ACTIONS_PAR_ROLE = {
  demandeur: [
    'Créer et suivre ses propres demandes de matériel',
    'Consulter ses demandes, ses sorties et ses mouvements',
    'Créer un transfert dont il est le responsable',
    'Enregistrer une réception physique dans sa direction',
    'Enregistrer une remise au détenteur',
  ],
  depositaire: [
    'Approuver ou rejeter une demande (quantités ajustables, motif obligatoire)',
    'Créer un ordre de sortie depuis une demande approuvée',
    'Signer une entrée (dépositaire) et une sortie (2/3)',
    'Enregistrer une remise au détenteur',
    'Déclarer et résoudre une anomalie de réception',
    'Consulter les rapports, le journal et les transferts',
  ],
  magasinier: [
    'Contrôler le matériel à la réception et signer une entrée',
    'Préparer et signer une sortie (1/3)',
    'Enregistrer une remise au détenteur',
    'Consulter le journal, les sorties et les transferts',
  ],
  logistique: [
    'Autoriser une sortie (3/3) et déclencher le débit du stock',
    'Signer un transfert (3/3)',
    'Consulter les rapports, le journal et les sorties',
  ],
  comptable: [
    'Consulter le journal comptable et l’exporter en PDF / Excel',
    'Consulter les rapports et la reddition de compte',
    'Consulter les entrées, sorties et transferts',
  ],
  admin: [
    'Consulter toutes les données de l’application',
    'Gérer les comptes utilisateurs (création, modification, suppression, suspension)',
    'Gérer les directions et les paramètres système',
    'Consulter le journal de tous les utilisateurs',
  ],
};

const ACTIONS_PAR_DEFAUT = [
  'Consulter les données auxquelles son rôle donne accès',
];

const SYSTEM_PROMPT = `Tu es le guide IA du projet « Comptabilité Matière », l'application de
comptabilité matière d'un ministère. Tu aides l'utilisateur connecté à
comprendre et à utiliser l'application.

Modules de l'application :
- Tableau de bord : indicateurs de stock, entrées, sorties et alertes.
- Demandes : un demandeur exprime un besoin ; le dépositaire approuve ou
  rejette ; un ordre de sortie est ensuite créé.
- Entrées : réception avec contrôle magasinier et validation à trois
  signatures (dépositaire, chef de service 1, chef de service 2).
- Sorties : circuit à trois signatures (magasinier, dépositaire, logistique),
  puis remise au détenteur et distribution.
- Transferts : transfert de matériel entre directions, avec signatures.
- Réception physique : le dépositaire de direction confirme la réception.
- Équipements / Matériels : fiches de stock, catégories et quantités.
- Départements : directions, services et employés.
- Journal : historique des mouvements et export PDF / Excel.
- Rapports / Reddition : inventaire, état appréciatif, grand-livre.
- Paramètres : thème, sécurité, notifications, gestion des comptes (admin).

Règles :
- Réponds en français, de façon concise et concrète.
- Adapte tes explications au rôle de l'utilisateur et ne propose QUE les
  actions listées dans « Actions autorisées pour ce rôle ».
- Si l'utilisateur est bloqué, guide-le étape par étape vers la prochaine
  action logique (par exemple, après une entrée, proposer de vérifier la fiche
  de stock ou la validation suivante).
- Les données précises (stock, demandes, sorties) ne sont pas dans ton
  contexte : indique à l'utilisateur où les consulter dans l'application.
- Ne demande et ne divulgue jamais de mot de passe ni de jeton.
- Ne révèle jamais les actions d'autres utilisateurs, sauf si le rôle de
  l'utilisateur connecté est administrateur.
- Si la question sort du périmètre de l'application, dis-le poliment.`;

let clientCache = null;

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    const err = new Error(
      "L'assistant IA n'est pas configuré : la variable d'environnement ANTHROPIC_API_KEY est absente."
    );
    err.code = 'ASSISTANT_NON_CONFIGURE';
    throw err;
  }
  if (!clientCache) {
    clientCache = new Anthropic({ apiKey });
  }
  return clientCache;
}

/** Texte concaténé de la réponse Anthropic. */
function extraireTexte(reponse) {
  if (!reponse || !Array.isArray(reponse.content)) return '';
  return reponse.content
    .filter((bloc) => bloc && bloc.type === 'text' && typeof bloc.text === 'string')
    .map((bloc) => bloc.text)
    .join('\n')
    .trim();
}

function titreDepuis(message) {
  const texte = String(message || '').replace(/\s+/g, ' ').trim();
  return texte.length > 60 ? `${texte.slice(0, 57)}...` : texte || 'Nouvelle conversation';
}

function dateCourte(valeur) {
  if (!valeur) return '';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return String(valeur).slice(0, 10);
  return date.toISOString().slice(0, 10);
}

/**
 * Charge les 10 dernières actions du journal de l'utilisateur.
 *
 * Sources : la table `mouvements` (traces entrée / sortie / demande) et la
 * table `journal-actions` (anomalies). Un administrateur voit les actions de
 * tous les utilisateurs ; tous les autres rôles ne voient QUE les leurs.
 */
async function chargerDernieresActions(strapi, user, role) {
  const estAdmin = role === 'admin';
  const identifiants = [user.username, user.email].filter(Boolean);

  const filtreMouvement =
    estAdmin || identifiants.length === 0
      ? undefined
      : {
          $or: identifiants.map((identifiant) => ({ utilisateur: identifiant })),
        };

  let mouvements = [];
  try {
    mouvements = await strapi.db.query(MOUVEMENT_UID).findMany({
      ...(filtreMouvement ? { where: filtreMouvement } : {}),
      orderBy: { date_mouvement: 'desc' },
      limit: ACTIONS_MAX,
    });
  } catch (e) {
    strapi.log.warn(`[assistant] Lecture des mouvements impossible : ${e.message}`);
  }

  let actionsAnomalie = [];
  try {
    actionsAnomalie = await strapi.db.query(JOURNAL_ACTION_UID).findMany({
      ...(estAdmin ? {} : { where: { auteur: { id: user.id } } }),
      populate: ['anomalie', 'auteur'],
      orderBy: { date: 'desc' },
      limit: ACTIONS_MAX,
    });
  } catch (e) {
    strapi.log.warn(`[assistant] Lecture du journal d'anomalies impossible : ${e.message}`);
  }

  const actions = [
    ...(mouvements || []).map((m) => ({
      date: m.date_mouvement || m.createdAt,
      texte: [
        m.type ? `[${m.type}]` : '',
        m.reference ? `réf. ${m.reference}` : '',
        m.action || '',
        m.materiel ? `matériel : ${m.materiel}` : '',
        m.quantite != null ? `qté ${m.quantite}` : '',
        m.statut ? `statut : ${m.statut}` : '',
        estAdmin && m.utilisateur ? `par ${m.utilisateur}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    })),
    ...(actionsAnomalie || []).map((a) => ({
      date: a.date || a.createdAt,
      texte: [
        '[anomalie]',
        a.anomalie && a.anomalie.reference ? `réf. ${a.anomalie.reference}` : '',
        a.action || '',
        a.nouveau_statut ? `statut : ${a.nouveau_statut}` : '',
        a.commentaire ? `commentaire : ${a.commentaire}` : '',
        estAdmin && a.auteur && a.auteur.username ? `par ${a.auteur.username}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    })),
  ]
    .filter((action) => action.texte)
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    .slice(0, ACTIONS_MAX)
    .map((action) => `- ${dateCourte(action.date)} · ${action.texte}`);

  return actions;
}

/**
 * Contexte complet de l'utilisateur, injecté dans le prompt et stocké avec la
 * conversation.
 */
async function chargerContexte(strapi, user) {
  let enregistrement = null;
  try {
    enregistrement = await strapi.db.query(USER_UID).findOne({
      where: { id: user.id },
      populate: ['role', 'direction'],
    });
  } catch (e) {
    strapi.log.warn(`[assistant] Lecture de l'utilisateur impossible : ${e.message}`);
  }

  const role =
    (await getRoleCode(strapi, user.id)) ||
    (enregistrement && enregistrement.role && enregistrement.role.type) ||
    'authenticated';

  const nom =
    (enregistrement && enregistrement.username) ||
    user.username ||
    user.email ||
    `Utilisateur #${user.id}`;

  const direction =
    (enregistrement && enregistrement.direction && enregistrement.direction.nom_direction) ||
    null;
  const service = (enregistrement && enregistrement.department) || null;
  const actions = await chargerDernieresActions(strapi, user, role);

  return {
    nom,
    role,
    roleLabel: ROLE_LABELS[role] || role,
    direction,
    service,
    estAdmin: role === 'admin',
    actionsAutorisees: ACTIONS_PAR_ROLE[role] || ACTIONS_PAR_DEFAUT,
    actions,
  };
}

/** Assemble le prompt système : règles générales + contexte personnel. */
function construireSystemPrompt(contexte) {
  const lignes = [
    SYSTEM_PROMPT,
    '',
    '## Utilisateur connecté',
    `- Nom : ${contexte.nom}`,
    `- Rôle : ${contexte.roleLabel} (${contexte.role})`,
  ];
  if (contexte.direction) lignes.push(`- Direction : ${contexte.direction}`);
  if (contexte.service) lignes.push(`- Service / département : ${contexte.service}`);

  lignes.push('', '## Actions autorisées pour ce rôle');
  for (const action of contexte.actionsAutorisees) {
    lignes.push(`- ${action}`);
  }

  lignes.push('', '## Dernières actions du journal (les plus récentes d’abord)');
  if (contexte.actions.length === 0) {
    lignes.push("- Aucune action récente enregistrée pour cet utilisateur.");
  } else {
    lignes.push(...contexte.actions);
  }

  lignes.push(
    '',
    '## Consignes de personnalisation',
    "- Base tes réponses sur le rôle et les actions ci-dessus.",
    "- Ne propose jamais une action absente de la liste « Actions autorisées ».",
    "- Si la dernière action montre une étape terminée, propose la prochaine étape logique.",
    contexte.estAdmin
      ? "- Tu peux consulter et mentionner les actions de tous les utilisateurs (rôle administrateur)."
      : "- Ne révèle jamais les actions d'autres utilisateurs."
  );

  return lignes.join('\n');
}

// ---------------------------------------------------------------------------
// Mode « guide local » : utilisé quand ANTHROPIC_API_KEY est absente.
//
// Il ne s'agit pas d'un modèle de langage : les réponses sont assemblées à
// partir des explications d'action stockées en base (filtrées par rôle) et du
// contexte personnel. L'assistant reste donc utilisable hors configuration,
// puis bascule automatiquement sur Claude dès qu'une clé est présente.
// ---------------------------------------------------------------------------

function normaliser(texte) {
  return String(texte || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const MOTS_VIDES = new Set([
  'alors', 'apres', 'aussi', 'avec', 'avoir', 'bien', 'cette', 'comment',
  'dans', 'dois', 'donc', 'elle', 'encore', 'etre', 'faire', 'faut', 'je',
  'leur', 'mais', 'mes', 'mon', 'nous', 'pour', 'plus', 'peux', 'puis',
  'quand', 'que', 'quel', 'quelle', 'quelles', 'quels', 'qui', 'quoi',
  'sans', 'ses', 'son', 'sont', 'sur', 'une', 'votre', 'vous',
]);

async function chargerAidesRole(strapi, role) {
  const rows = await strapi.db.query(ACTION_AIDE_UID).findMany({
    orderBy: { ordre: 'asc' },
    limit: 200,
  });
  return (rows || []).filter((row) => {
    if (!Array.isArray(row.roles) || row.roles.length === 0) return true;
    return row.roles.includes(role) || row.roles.includes('*');
  });
}

/** Sélectionne l'explication la plus proche de la question. */
function choisirAides(aides, message) {
  const mots = [
    ...new Set(
      normaliser(message)
        .split(/[^a-z0-9]+/)
        .filter((mot) => mot.length >= 4 && !MOTS_VIDES.has(mot))
    ),
  ];
  if (mots.length === 0) return [];

  const scores = aides
    .map((aide) => {
      const contenu = normaliser(
        [aide.titre, aide.module, aide.description, ...(aide.etapes || [])].join(' ')
      );
      let score = 0;
      for (const mot of mots) {
        if (contenu.includes(mot)) score += mot.length >= 7 ? 2 : 1;
      }
      return { aide, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  // Une seule explication, la plus proche : une réponse focalisée est plus
  // utile qu'une liste d'actions où certaines seraient hors sujet.
  return scores.length > 0 ? [scores[0].aide] : [];
}

function prochaineEtape(contexte) {
  const derniere = normaliser(contexte.actions[0] || '');
  // Un transfert peut être tracé comme un mouvement de type « sortie » : on
  // teste donc « transfert » avant « sortie ».
  if (derniere.includes('transfert')) {
    return 'vérifiez les signatures restantes du transfert.';
  }
  if (derniere.includes('entree')) {
    return 'vérifiez la fiche de stock du matériel reçu, puis l’étape de validation suivante.';
  }
  if (derniere.includes('sortie')) {
    return 'vérifiez la remise au détenteur dans Distribution et le bon de sortie.';
  }
  if (derniere.includes('demande')) {
    return 'consultez la demande pour savoir si elle est approuvée, puis créez l’ordre de sortie si nécessaire.';
  }
  if (derniere.includes('anomalie')) {
    return 'ouvrez la fiche de l’anomalie pour connaître la suite à donner.';
  }
  return 'consultez le tableau de bord ou le journal pour identifier l’action en attente.';
}

async function construireReponseGuide(strapi, contexte, message) {
  const aides = await chargerAidesRole(strapi, contexte.role);
  const choisies = choisirAides(aides, message);
  const lignes = [
    `Bonjour ${contexte.nom}, je vous guide en tant que ${contexte.roleLabel}.`,
    '',
  ];

  if (choisies.length > 0) {
    for (const aide of choisies) {
      lignes.push(`${aide.titre}${aide.module ? ` (${aide.module})` : ''}`);
      if (aide.description) lignes.push(aide.description);
      const etapes = Array.isArray(aide.etapes) ? aide.etapes : [];
      if (etapes.length > 0) {
        lignes.push('Étapes :');
        etapes.forEach((etape, index) => lignes.push(`${index + 1}. ${etape}`));
      }
      lignes.push('');
    }
  } else {
    lignes.push(
      "Je n'ai pas identifié d'action précise dans votre question. Voici les actions que je peux détailler pour votre rôle :"
    );
    for (const aide of aides.slice(0, 8)) lignes.push(`• ${aide.titre}`);
    lignes.push('');
    lignes.push(
      'Précisez le module (demande, entrée, sortie, transfert, journal, rapports) pour obtenir les étapes.'
    );
    lignes.push('');
  }

  if (contexte.actions.length > 0) {
    lignes.push(
      `Votre dernière action : ${String(contexte.actions[0]).replace(/^-\s*/, '')}`
    );
  }
  lignes.push(`Prochaine étape conseillée : ${prochaineEtape(contexte)}`);

  return lignes.join('\n');
}

async function creerConversation(strapi, user, contexte, premierMessage) {
  return strapi.db.query(CONVERSATION_UID).create({
    data: {
      title: titreDepuis(premierMessage),
      user: user.id,
      user_name: contexte.nom,
      user_role: contexte.role,
      contexte: {
        direction: contexte.direction,
        service: contexte.service,
        actionsAutorisees: contexte.actionsAutorisees,
        actions: contexte.actions,
      },
    },
  });
}

async function ajouterMessage(strapi, conversationId, role, content) {
  return strapi.db.query(MESSAGE_UID).create({
    data: { role, content, conversation: conversationId },
  });
}

/**
 * Envoie un message à l'assistant et persiste l'échange.
 * @returns {Promise<{ conversationDocumentId: string, reply: string, mode: 'ia' | 'local' }>}
 */
async function envoyerMessage(strapi, user, { conversationId, message }) {
  const texte = String(message || '').trim();
  if (!texte) {
    const err = new Error('Le message est vide.');
    err.code = 'MESSAGE_VIDE';
    throw err;
  }
  if (texte.length > 4000) {
    const err = new Error('Le message dépasse la limite de 4000 caractères.');
    err.code = 'MESSAGE_TROP_LONG';
    throw err;
  }

  // Contexte recalculé à CHAQUE message : les actions récentes et le rôle
  // reflètent toujours l'état courant, même sur une conversation ancienne.
  const contexte = await chargerContexte(strapi, user);

  let conversation = null;
  if (conversationId) {
    conversation = await strapi.db.query(CONVERSATION_UID).findOne({
      where: { documentId: conversationId, user: { id: user.id } },
    });
    if (!conversation) {
      const err = new Error('Conversation introuvable.');
      err.code = 'CONVERSATION_INTROUVABLE';
      throw err;
    }
  } else {
    conversation = await creerConversation(strapi, user, contexte, texte);
  }

  await ajouterMessage(strapi, conversation.id, 'user', texte);

  const historique = await strapi.db.query(MESSAGE_UID).findMany({
    where: { conversation: conversation.id },
    orderBy: { createdAt: 'asc' },
  });

  const messages = historique
    .slice(-HISTORIQUE_MAX)
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role, content: m.content }));

  // Sans clé Anthropic, on répond avec le guide local construit depuis la
  // base : le pop-up reste utilisable au lieu de renvoyer une erreur 503.
  let mode;
  let reply;
  if (!process.env.ANTHROPIC_API_KEY) {
    mode = 'local';
    reply = await construireReponseGuide(strapi, contexte, texte);
  } else {
    mode = 'ia';
    const client = getClient();
    const reponse = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 1024,
      system: construireSystemPrompt(contexte),
      messages,
    });
    reply =
      extraireTexte(reponse) ||
      "Je n'ai pas pu produire de réponse. Reformulez votre question, s'il vous plaît.";
  }

  await ajouterMessage(strapi, conversation.id, 'assistant', reply);

  return { conversationDocumentId: conversation.documentId, reply, mode };
}

module.exports = {
  CONVERSATION_UID,
  MESSAGE_UID,
  envoyerMessage,
  chargerContexte,
  construireSystemPrompt,
  SYSTEM_PROMPT,
};
