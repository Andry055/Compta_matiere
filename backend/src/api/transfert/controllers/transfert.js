'use strict';

/**
 * transfert controller
 *
 * Endpoints (routes/transfert.js) :
 *   GET  /api/transferts                  lecture authentifiée (find) —
 *                                         périmètre direction pour un demandeur
 *   GET  /api/transferts/:id              lecture authentifiée (findOne)
 *   POST /api/transferts/create-complete  création complète (auth)
 *   POST /api/transferts/:documentId/sign signature contrôlée par rôle (auth)
 *
 * Règle métier stricte : un transfert n'est « validee » QUE si TOUTES les
 * signatures attendues sont présentes, dans l'ordre du circuit (mêmes règles
 * que frontend/src/lib/transferts.ts) :
 *
 *   1/3 Responsable du transfert (le créateur, ou l'admin)
 *   2/3 Dépositaire
 *   3/3 Logistique
 *
 * Un profil « demandeur » ne peut jamais signer à la place d'un responsable
 * (sauf 1/3 sur SON propre transfert, en tant que créateur). Le contrôle est
 * effectué ICI, côté serveur (roleGuard.js). Une signature déjà posée n'est
 * jamais modifiable (double signature refusée avec 409).
 */

const { createCoreController } = require('@strapi/strapi').factories;
const {
  guardedCoreController,
  getRoleCode,
  DEMANDEUR_ROLE,
  ADMIN_ROLE,
} = require('../../../utils/roleGuard');
const { circuitTransfert } = require('../utils/signatureRule');
const {
  findUtilisateursParDirection,
} = require('../../../utils/destinatairesNotifications');
const {
  creerEntreesTransfert,
  distribuerNotifications,
} = require('../../notification-outbox/services/notification-outbox');

const TRANSFERT_UID = 'api::transfert.transfert';
const MOUVEMENT_UID = 'api::mouvement.mouvement';
const DIRECTION_UID = 'api::direction.direction';
const ENTREE_LIGNE_UID = 'api::entree-ligne.entree-ligne';
const MATERIAL_UID = 'api::material.material';


const SIGNATURE_ROLES = {
  responsable_transfert: {
    flag: 'responsable_transfert_signed',
    dateField: 'date_signature_responsable_transfert',
    signerField: 'signataire_responsable_transfert',
    order: 1,
  },
  depositaire: {
    flag: 'depositaire_signed',
    dateField: 'date_signature_depositaire',
    signerField: 'signataire_depositaire',
    order: 2,
  },
  logistique: {
    flag: 'logistique_signed',
    dateField: 'date_signature_logistique',
    signerField: 'signataire_logistique',
    order: 3,
  },
};

/**
 * Rôles autorisés pour signer `roleKey` (cohérent avec le frontend
 * frontend/src/lib/transferts.ts -> peutValiderTransfert) :
 *   responsable_transfert -> le CRÉATEUR du transfert (ou admin)
 *   depositaire           -> depositaire (ou admin)
 *   logistique            -> logistique (ou admin)
 */
const ROLE_FOR_SIGNATURE = {
  depositaire: ['depositaire'],
  logistique: ['logistique'],
};

function forbid(ctx, message, status = 403) {
  ctx.status = status;
  ctx.body = {
    error: {
      status,
      name: status === 409 ? 'ConflictError' : 'ForbiddenError',
      message,
    },
  };
  return ctx.body;
}

function badRequest(ctx, message) {
  ctx.status = 400;
  ctx.body = {
    error: { status: 400, name: 'ValidationError', message },
  };
  return ctx.body;
}

/** Nombre de signatures déjà posées SUR LE CIRCUIT attendu. */
function signaturesPosees(transfert, circuit) {
  return circuit.filter((cle) => transfert[SIGNATURE_ROLES[cle].flag] === true).length;
}

/** Token unique pour le QR Code du transfert (aucune donnée sensible). */
function genererQrToken() {
  return `TRF-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`.toUpperCase();
}

function nombrePositif(valeur) {
  const nombre = Number(valeur);
  return Number.isFinite(nombre) && nombre > 0 ? nombre : 0;
}

/**
 * Nomenclature et valeur unitaire du matériel transféré, RELIÉES À LA BASE.
 *
 * Le formulaire les envoie quand il les connaît (ligne de stock) ; sinon le
 * serveur les retrouve depuis la ligne d'entrée du matériel (référence, puis
 * désignation) ou, à défaut, depuis sa fiche matériel. Ces valeurs sont
 * persistées sur le transfert : le mini-journal peut donc afficher la
 * nomenclature et calculer le montant sans dépendre du navigateur.
 */
async function resoudreValeursMateriel(app, body) {
  let nomenclature = String(body.nomenclature || '').trim();
  let valeurUnitaire = nombrePositif(body.valeur_unitaire);
  if (nomenclature && valeurUnitaire) return { nomenclature, valeurUnitaire };

  const reference = String(body.materiel_reference || '').trim();
  const designation = String(body.materiel || '').trim();

  let ligne = null;
  if (reference) {
    const lignes = await app.db.query(ENTREE_LIGNE_UID).findMany({
      filters: { reference: { $eqi: reference } },
      populate: ['materiel'],
      orderBy: { id: 'desc' },
      limit: 1,
    });
    ligne = lignes[0] || null;
  }
  if (!ligne && designation) {
    const lignes = await app.db.query(ENTREE_LIGNE_UID).findMany({
      filters: { designation: { $eqi: designation } },
      populate: ['materiel'],
      orderBy: { id: 'desc' },
      limit: 1,
    });
    ligne = lignes[0] || null;
  }

  let fiche = (ligne && ligne.materiel) || null;
  if (!fiche && designation) {
    const fiches = await app.db.query(MATERIAL_UID).findMany({
      filters: { designation: { $eqi: designation } },
      orderBy: { id: 'desc' },
      limit: 1,
    });
    fiche = fiches[0] || null;
  }

  return {
    nomenclature:
      nomenclature ||
      String((ligne && ligne.nomenclature) || (fiche && fiche.nomenclature) || '').trim(),
    valeurUnitaire:
      valeurUnitaire ||
      nombrePositif(ligne && ligne.valeur_unitaire) ||
      nombrePositif(fiche && fiche.valeur_unitaire),
  };
}

async function loadTransfert(strapi, documentId) {
  return strapi.documents(TRANSFERT_UID).findOne({ documentId });
}

/**
 * Le Demandeur ne signe jamais une validation « responsable » ; il peut
 * seulement apposer la 1/3 sur SON PROPRE transfert (en tant que créateur).
 */
async function peutSignerResponsableTransfert(strapi, ctx, transfert) {
  const user = ctx.state && ctx.state.user;
  if (!user) return false;
  const code = (await getRoleCode(strapi, user.id)).toLowerCase();
  if (code === ADMIN_ROLE) return false;
  if (code === DEMANDEUR_ROLE) {
    const estCreateur =
      (!!user.username && user.username === transfert.createur) ||
      (!!user.email && user.email === transfert.createur_email);
    return estCreateur;
  }
  return false;
}

/** Trace l'action dans la table `mouvements` (historique non modifiable). */
async function tracerMouvement(
  strapi,
  transfert,
  action,
  statut,
  observations,
  utilisateur = '',
  type = 'sortie'
) {
  try {
    await strapi.documents(MOUVEMENT_UID).create({
      data: {
        reference: transfert.reference,
        // « sortie » côté direction d'origine, « entrée » côté direction
        // destinataire : le mouvement n'a pas de type « transfert ».
        type,
        date_mouvement: new Date().toISOString().slice(0, 10),
        utilisateur,
        action,
        materiel: transfert.materiel || '—',
        quantite: Number(transfert.quantite) || 0,
        statut,
        observations:
          observations ||
          `Transfert ${transfert.service_source || '—'} → ${
            transfert.direction_destinataire || transfert.service_destinataire || '—'
          } (Direction d'origine ${transfert.direction || '—'})`,
      },
    });
  } catch (e) {
    strapi.log.warn(`[transfert] Historique non tracé : ${e.message}`);
  }
}

function baseHandler(ctrl, nom, ctx) {
  const base = Object.getPrototypeOf(ctrl);
  const handler = base && base[nom];
  if (typeof handler !== 'function') {
    throw new Error(`Handler core « ${nom} » introuvable sur ${TRANSFERT_UID}.`);
  }
  return handler.call(ctrl, ctx);
}

async function isDemandeurSession(strapi, ctx) {
  const user = ctx.state && ctx.state.user;
  if (!user || !user.id) return false;
  const code = await getRoleCode(strapi, user.id);
  return String(code || '').toLowerCase() === DEMANDEUR_ROLE;
}

/** Normalise un libellé de direction (minuscules, sans accents, espaces uniques). */
function normaliserLibelle(valeur) {
  return String(valeur || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function notifierDirectionDestinataire(app, transfert) {
  try {
    const libelleDestination = String(
      transfert.direction_destinataire || transfert.direction || ''
    ).trim();
    if (!libelleDestination) {
      app.log.warn(
        `[transfert] ${transfert.reference} validé sans direction destinataire : notification non envoyée.`
      );
      return;
    }

    const directions = await app.documents(DIRECTION_UID).findMany({
      fields: ['documentId', 'nom_direction', 'abreviation'],
      limit: -1,
    });
    const libelleNormalise = normaliserLibelle(libelleDestination);
    const direction = (directions || []).find((row) =>
      [row.nom_direction, row.abreviation].some(
        (libelle) => normaliserLibelle(libelle) === libelleNormalise
      )
    );
    if (!direction) {
      app.log.warn(
        `[transfert] Direction destinataire "${libelleDestination}" introuvable pour ${transfert.reference} : notification non envoyée.`
      );
      return;
    }

    const destinataires = await findUtilisateursParDirection(
      app,
      direction.documentId
    );
    if (destinataires.length === 0) {
      app.log.warn(
        `[transfert] Aucun utilisateur associé à la direction destinataire "${libelleDestination}" pour ${transfert.reference}.`
      );
      return;
    }

    const date = transfert.date_signature_logistique || new Date().toISOString();
    const payload = {
      transferDocumentId: transfert.documentId,
      reference: transfert.reference,
      direction: direction.nom_direction || libelleDestination,
      origine: transfert.direction || '—',
      materiel: transfert.materiel || '—',
      quantite: Number(transfert.quantite) || 0,
      date,
      message: `Le transfert ${transfert.reference} est validé : ${transfert.materiel || 'le matériel'} rejoint votre direction (${direction.nom_direction || libelleDestination}) depuis ${transfert.direction || '—'}.`,
    };

    await creerEntreesTransfert(
      app,
      transfert.documentId,
      destinataires,
      payload
    );
    const resultat = await distribuerNotifications(app);
    if (resultat.echecs > 0) {
      app.log.warn(
        `[transfert] ${resultat.echecs} notification(s) de ${transfert.reference} restent à distribuer.`
      );
    }
  } catch (e) {
    app.log.warn(
      `[transfert] Échec de la notification à la direction destinataire pour ${transfert.reference} : ${e.message}`
    );
  }
}

/**
 * Libellés qui désignent la direction du compte : la composante Direction du
 * département (« DRH ») et, quand le référentiel la connaît, son nom complet
 * et son abréviation. Les transferts enregistrent le NOM complet : le
 * rapprochement ne peut pas se faire sur le seul département.
 */
async function libellesDirectionUtilisateur(strapi, user) {
  const departement = String((user && user.department) || '');
  const composante = departement.split(' - ')[0].trim();
  if (!composante) return [];

  let references = [];
  try {
    references = await strapi.documents(DIRECTION_UID).findMany({
      filters: {
        $or: [
          { nom_direction: { $eqi: composante } },
          { abreviation: { $eqi: composante } },
        ],
      },
      fields: ['nom_direction', 'abreviation'],
      limit: -1,
    });
  } catch (e) {
    strapi.log.warn(`[transfert] Référentiel des directions indisponible : ${e.message}`);
  }

  const libelles = new Set([composante]);
  for (const reference of references || []) {
    if (reference.nom_direction) libelles.add(reference.nom_direction);
    if (reference.abreviation) libelles.add(reference.abreviation);
  }
  return [...libelles];
}

/**
 * Filtre « transfert de la direction » : transferts partant de (ou arrivant
 * dans) l'une des directions de l'utilisateur.
 */
function filtreDirection(libelles) {
  if (!libelles.length) return { documentId: { $in: [] } };
  return {
    $or: libelles.flatMap((libelle) => [
      { direction: { $eqi: libelle } },
      { direction_destinataire: { $eqi: libelle } },
    ]),
  };
}

module.exports = guardedCoreController(createCoreController, TRANSFERT_UID, {
  /**
   * GET /api/transferts
   * Le Demandeur ne reçoit QUE les transferts de sa direction (origine ou
   * destination) — jamais la liste complète, et jamais ceux d'une autre
   * direction. Les autres rôles lisent tout.
   */
  async find(ctx) {
    const app = strapi;
    if (await isDemandeurSession(app, ctx)) {
      const filtres = filtreDirection(
        await libellesDirectionUtilisateur(app, ctx.state.user)
      );
      ctx.query.filters = ctx.query.filters
        ? { $and: [ctx.query.filters, filtres] }
        : filtres;
    }
    return baseHandler(this, 'find', ctx);
  },

  /**
   * GET /api/transferts/:documentId
   * Même périmètre, appliqué au transfert visé (404, jamais 403).
   */
  async findOne(ctx) {
    const app = strapi;
    if (await isDemandeurSession(app, ctx)) {
      const documentId = ctx.params.id || ctx.params.documentId;
      // Transfert hors direction : 404 (jamais 403, même règle que les sorties).
      const transfert = await app.documents(TRANSFERT_UID).findOne({
        documentId,
        fields: ['documentId', 'direction', 'direction_destinataire'],
      });
      if (!transfert) return forbid(ctx, 'Transfert introuvable.', 404);
      const libelles = (
        await libellesDirectionUtilisateur(app, ctx.state.user)
      ).map(normaliserLibelle);
      const accessible = [
        normaliserLibelle(transfert.direction),
        normaliserLibelle(transfert.direction_destinataire),
      ].some((valeur) => valeur && libelles.includes(valeur));
      if (!accessible) return forbid(ctx, 'Transfert introuvable.', 404);
    }
    return baseHandler(this, 'findOne', ctx);
  },

  /**
   * POST /api/transferts/create-complete
   * Création d'un transfert : un matériel déjà enregistré rejoint une autre
   * Direction (`direction_destinataire`) — ou un autre service (ancien format
   * interne via `service_destinataire`). Pas de sortie, pas de nouvelle
   * entrée : seule la destination du matériel change.
   * Les drapeaux de signature sont TOUJOURS initialisés à false : impossible
   * de fabriquer un transfert déjà validé.
   */
  async createComplete(ctx) {
    const app = strapi;
    const user = ctx.state && ctx.state.user;
    // L'administrateur est en consultation seule : il ne crée aucun transfert.
    if (user && user.id) {
      const code = (await getRoleCode(app, user.id)).toLowerCase();
      if (code === ADMIN_ROLE) {
        return forbid(
          ctx,
          "Le compte administrateur est en consultation seule : il ne peut pas créer de transfert."
        );
      }
    }
    const body = (ctx.request.body && ctx.request.body.data) || ctx.request.body || {};

    // --- Validation des champs obligatoires --------------------------------
    if (!body.direction) return badRequest(ctx, 'Direction obligatoire.');
    if (!body.service_source) return badRequest(ctx, 'Service source obligatoire.');
    // Destination : une Direction (nouveau circuit, l'UI n'impose plus de
    // service destinataire) et/ou un service (ancien circuit interne).
    const directionDestinataire = String(body.direction_destinataire || '').trim();
    const serviceDestinataire = String(body.service_destinataire || '').trim();
    if (!directionDestinataire && !serviceDestinataire) {
      return badRequest(ctx, 'Direction destinataire obligatoire.');
    }
    if (!body.materiel) return badRequest(ctx, 'Matériel obligatoire.');
    const quantite = Number(body.quantite);
    if (!Number.isFinite(quantite) || quantite <= 0) {
      return badRequest(ctx, 'Quantité invalide : elle doit être supérieure à 0.');
    }
    if (
      serviceDestinataire &&
      serviceDestinataire.toLowerCase() === String(body.service_source).trim().toLowerCase()
    ) {
      return badRequest(
        ctx,
        'Le service source et le service destinataire doivent être différents (même service = aucun transfert).'
      );
    }
    if (
      !serviceDestinataire &&
      directionDestinataire.toLowerCase() === String(body.direction).trim().toLowerCase()
    ) {
      return badRequest(
        ctx,
        "La Direction destinataire doit être différente de la Direction d'origine (sinon : transfert interne)."
      );
    }
    if (!body.responsable_transfert) {
      return badRequest(ctx, 'Veuillez indiquer le Responsable du transfert.');
    }
    if (!body.depositaire) {
      return badRequest(ctx, 'Veuillez indiquer le Dépositaire.');
    }

    // Nomenclature / valeur unitaire : reprises de la base quand le client ne
    // les fournit pas (matériel déjà enregistré dans le stock).
    const valeursMateriel = await resoudreValeursMateriel(app, body);

    // --- Génération automatique de la référence TRF-AAAA-NNN ---------------
    let reference = body.reference;
    if (!reference) {
      const annee = new Date(body.date || Date.now()).getFullYear();
      const prefixe = `TRF-${annee}-`;
      const existantes = await app.documents(TRANSFERT_UID).findMany({
        filters: { reference: { $startsWith: prefixe } },
        limit: -1,
      });
      const numeros = (existantes || [])
        .map((row) => Number((row.reference || '').slice(prefixe.length)))
        .filter((n) => Number.isFinite(n));
      const suivant = (numeros.length ? Math.max(...numeros) : 0) + 1;
      reference = `${prefixe}${String(suivant).padStart(3, '0')}`;
    }

    const createur =
      (ctx.state && ctx.state.user && (ctx.state.user.username || ctx.state.user.email)) ||
      body.createur ||
      '';

    // --- Création (signatures toujours à false) ------------------------------
    let transfert;
    try {
      transfert = await app.documents(TRANSFERT_UID).create({
        data: {
          reference,
          date: body.date || new Date().toISOString().slice(0, 10),
          direction: body.direction || null,
          direction_destinataire: directionDestinataire || null,
          service_source: body.service_source || null,
          service_destinataire: serviceDestinataire || null,
          materiel: body.materiel || null,
          materiel_reference: body.materiel_reference || null,
          nomenclature: valeursMateriel.nomenclature || null,
          valeur_unitaire: valeursMateriel.valeurUnitaire || null,
          quantite,
          motif: body.motif || null,
          observation: body.observation || null,
          createur,
          createur_email: body.createur_email || (ctx.state && ctx.state.user && ctx.state.user.email) || null,
          responsable_transfert: body.responsable_transfert || null,
          depositaire: body.depositaire || null,
          logistique: body.logistique || null,
          responsable_transfert_signed: false,
          depositaire_signed: false,
          logistique_signed: false,
          statut: 'en_attente',
          historique: [
            {
              date: new Date().toISOString().slice(0, 10),
              libelle: `Création du transfert par ${createur || '—'}`,
            },
          ],
          qr_token: genererQrToken(),
        },
      });
    } catch (e) {
      return badRequest(ctx, `Création impossible : ${e.message}`);
    }

    await tracerMouvement(
      app,
      transfert,
      'Transfert créée',
      'en_attente',
      null,
      createur
    );

    ctx.status = 201;
    return { data: transfert };
  },

  /**
   * POST /api/transferts/:documentId/sign
   * Signature d'un transfert :
   *   { role: 'responsable_transfert' | 'depositaire' | 'logistique' }
   * - le rôle connecté doit correspondre au signataire demandé ;
   * - le circuit attendu est de 3 signatures ;
   * - l'ordre du workflow est respecté ;
   * - une signature déjà posée ne peut pas être re-signée (409) ;
   * - un transfert validé n'est plus modifiable ;
   * - validation finale automatique à n/n (le stock est recalculé côté client).
   */
  async sign(ctx) {
    const app = strapi;
    const { documentId } = ctx.params;
    const body = (ctx.request.body && ctx.request.body.data) || ctx.request.body || {};
    const roleKey = body.role;

    if (!SIGNATURE_ROLES[roleKey]) {
      return badRequest(
        ctx,
        'Rôle de signature inconnu (responsable_transfert, depositaire, logistique).'
      );
    }

    // --- Contrôle du rôle connecté ------------------------------------------
    const user = ctx.state && ctx.state.user;
    if (!user) {
      return forbid(ctx, 'Authentification requise pour signer un transfert.', 401);
    }
    const code = (await getRoleCode(app, user.id)).toLowerCase();

    // L'administrateur est en consultation seule : aucune signature.
    if (code === ADMIN_ROLE) {
      return forbid(
        ctx,
        "Le compte administrateur est en consultation seule : il ne peut pas signer un transfert."
      );
    }

    const transfert = await loadTransfert(app, documentId);
    if (!transfert) {
      ctx.status = 404;
      ctx.body = { error: { status: 404, name: 'NotFound', message: 'Transfert introuvable.' } };
      return ctx.body;
    }

    const config = SIGNATURE_ROLES[roleKey];

    // --- Circuit attendu pour CE transfert : 3 validations -------------------
    const circuit = circuitTransfert(transfert);
    const attendues = circuit.length;
    if (!circuit.includes(roleKey)) {
      return badRequest(ctx, "Cette validation n'existe plus dans le circuit d'approbation.");
    }

    // Correspondance stricte entre le rôle connecté et la signature demandée.
    if (roleKey === 'responsable_transfert') {
      const autorise = await peutSignerResponsableTransfert(app, ctx, transfert);
      if (!autorise) {
        return forbid(
          ctx,
          'Seul le créateur du transfert (Responsable du transfert) peut apposer cette signature.'
        );
      }
    } else if (!ROLE_FOR_SIGNATURE[roleKey].includes(code)) {
      return forbid(
        ctx,
        `Votre rôle ne permet pas d'apposer la signature « ${roleKey.replace(/_/g, ' ')} ».`
      );
    }

    // --- Transfert déjà validé : immuable ----------------------------------
    const nbAvant = signaturesPosees(transfert, circuit);
    if (nbAvant === attendues || transfert.statut === 'validee') {
      return forbid(
        ctx,
        `Transfert déjà validé (${attendues}/${attendues}) : il n'est plus modifiable.`,
        409
      );
    }

    // --- Double signature interdite -------------------------------------------
    if (transfert[config.flag] === true) {
      return forbid(ctx, 'Cette signature a déjà été enregistrée et ne peut pas être modifiée.', 409);
    }

    // --- Ordre du workflow : les signatures précédentes du circuit doivent
    //     exister (un rôle hors circuit n'est jamais un prérequis) ------------
    for (const autreRole of circuit) {
      const autreConfig = SIGNATURE_ROLES[autreRole];
      if (autreConfig.order < config.order && transfert[autreConfig.flag] !== true) {
        return badRequest(
          ctx,
          `Workflow respecté : la signature ${autreRole.replace(/_/g, ' ')} doit être apposée avant celle-ci.`
        );
      }
    }

    // --- Pose de la signature --------------------------------------------------
    const signataire = user.username || user.email || `Utilisateur #${user.id}`;
    await app.documents(TRANSFERT_UID).update({
      documentId,
      data: {
        [config.flag]: true,
        [config.signerField]: signataire,
      },
    });

    // Recalcul du nombre de signatures SUR LE CIRCUIT attendu
    const apres = await loadTransfert(app, documentId);
    const nbSignatures = signaturesPosees(apres, circuit);

    const destination = apres.direction_destinataire || apres.service_destinataire || '—';
    const origine = apres.direction || '—';

    let statutFinal = 'en_attente'; // partiellement signée (1/3…2/3)
    if (nbSignatures === attendues) {
      // Validation finale UNIQUEMENT ici (n/n).
      await app.documents(TRANSFERT_UID).update({ documentId, data: { statut: 'validee' } });
      statutFinal = 'validee';

      // À la validation, le matériel SORT de la direction d'origine et
      // ARRIVE dans la direction destinataire : deux mouvements distincts
      // sont tracés pour que chaque registre de direction le retrouve.
      await tracerMouvement(
        app,
        apres,
        "Sortie — transfert vers une autre direction",
        'validee',
        `Transfert validé : le matériel quitte ${origine} (${apres.service_source || '—'}) vers ${destination}. Quantité : −${apres.quantite}.`,
        signataire,
        'sortie'
      );
      await tracerMouvement(
        app,
        apres,
        "Entrée — transfert depuis une autre direction",
        'validee',
        `Transfert validé : le matériel arrive dans ${destination} depuis ${origine}. Quantité : +${apres.quantite}.`,
        signataire,
        'entree'
      );
    }

    await tracerMouvement(
      app,
      apres,
      `Signature ${roleKey.replace(/_/g, ' ')}`,
      statutFinal,
      nbSignatures === attendues
        ? `Transfert validé : les ${attendues} signatures sont réunies. Stock : −${apres.quantite} (${apres.service_source}) / +${apres.quantite} (${destination}).`
        : `Validation ${nbSignatures}/${attendues}`,
      signataire
    );

    const finale = await loadTransfert(app, documentId);
    if (statutFinal === 'validee') {
      await notifierDirectionDestinataire(app, finale);
    }
    return { data: finale, meta: { signatures: nbSignatures, statut: statutFinal } };
  },
});
