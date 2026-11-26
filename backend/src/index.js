'use strict';

// ---------------------------------------------------------------------------
// Jeu de données de démarrage (repris du mock frontend src/components/Departments.tsx)
// Structure : Directions -> Services -> Employés
// ---------------------------------------------------------------------------
const SEED_DIRECTIONS = [
  {
    nom_direction: 'Direction Logistique',
    abreviation: 'DLOG',
    description:
      'Direction en charge de la gestion des équipements et de la comptabilité matière',
    directeur: 'Dr. RAZAFY Jean Pierre',
    directeur_email: 'jp.razafy@ministere.gov.mg',
    localisation: 'Bâtiment Principal - 2ème étage',
    services: [
      {
        nom_service: 'Service Comptabilité Matière',
        description: 'Gestion des entrées, sorties et inventaires',
        responsable: 'Mme RAKOTO Marie (Admin Système)',
        responsable_email: 'm.rakoto@ministere.gov.mg',
        localisation: 'Bureau 201',
        employees: [
          { im: 'MIN.001', CIN: '101234567890', nom: 'RAKOTO', prenom: 'Marie', sexe: 'féminin', fonction: 'Responsable Comptabilité Matière (Admin)', email: 'm.rakoto@ministere.gov.mg', phone: '+261 20 22 123 45' },
          { im: 'MIN.002', CIN: '101234567891', nom: 'RAMAROSON', prenom: 'Jean', sexe: 'masculin', fonction: 'Gestionnaire Matériel', email: 'j.ramaroson@ministere.gov.mg', phone: '+261 20 22 123 46' },
          { im: 'MIN.003', CIN: '101234567892', nom: 'RANDRIAMAMPIONONA', prenom: 'Sophie', sexe: 'féminin', fonction: 'Agent Comptable', email: 's.randriamampionona@ministere.gov.mg', phone: '+261 20 22 123 47' },
        ],
      },
      {
        nom_service: 'Service Approvisionnement',
        description: 'Gestion des achats et approvisionnements',
        responsable: 'M. ANDRY Paul',
        responsable_email: 'p.andry@ministere.gov.mg',
        localisation: 'Bureau 202',
        employees: [
          { im: 'MIN.004', CIN: '101234567893', nom: 'ANDRY', prenom: 'Paul', sexe: 'masculin', fonction: 'Chef Service Approvisionnement', email: 'p.andry@ministere.gov.mg', phone: '+261 20 22 123 48' },
          { im: 'MIN.005', CIN: '101234567894', nom: 'RATSIMBAZAFY', prenom: 'Hery', sexe: 'masculin', fonction: 'Agent Approvisionnement', email: 'h.ratsimbazafy@ministere.gov.mg', phone: '+261 20 22 123 49' },
        ],
      },
      {
        nom_service: 'Service Maintenance',
        description: 'Maintenance préventive et curative des équipements',
        responsable: 'M. RABE Michel',
        responsable_email: 'm.rabe@ministere.gov.mg',
        localisation: 'Bureau 203',
        employees: [
          { im: 'MIN.006', CIN: '101234567895', nom: 'RABE', prenom: 'Michel', sexe: 'masculin', fonction: 'Responsable Maintenance', email: 'm.rabe@ministere.gov.mg', phone: '+261 20 22 123 50' },
          { im: 'MIN.007', CIN: '101234567896', nom: 'RAKOTONIRINA', prenom: 'Lova', sexe: 'féminin', fonction: 'Technicien Maintenance', email: 'l.rakotonirina@ministere.gov.mg', phone: '+261 20 22 123 51' },
        ],
      },
    ],
  },
  {
    nom_direction: 'Direction des Ressources Humaines',
    abreviation: 'DRH',
    description: 'Direction en charge de la gestion du personnel et des carrières',
    directeur: 'Dr. RANAIVO Claudine',
    directeur_email: 'c.ranaivo@ministere.gov.mg',
    localisation: 'Bâtiment RH - 1er étage',
    services: [
      {
        nom_service: 'Service Gestion Personnel',
        description: 'Gestion administrative du personnel',
        responsable: 'Mme RAZANADRA Voahangy',
        responsable_email: 'v.razanadra@ministere.gov.mg',
        localisation: 'Bureau 101',
        employees: [
          { im: 'MIN.008', CIN: '201234567890', nom: 'RAZANADRA', prenom: 'Voahangy', sexe: 'féminin', fonction: 'Chef Service Personnel', email: 'v.razanadra@ministere.gov.mg', phone: '+261 20 22 234 45' },
          { im: 'MIN.009', CIN: '201234567891', nom: 'RASOLOFONIAINA', prenom: 'Fidy', sexe: 'masculin', fonction: 'Gestionnaire RH', email: 'f.rasolofoniaina@ministere.gov.mg', phone: '+261 20 22 234 46' },
        ],
      },
      {
        nom_service: 'Service Formation',
        description: 'Formation et développement des compétences',
        responsable: 'M. RAJAONARISON Hery',
        responsable_email: 'h.rajaonarison@ministere.gov.mg',
        localisation: 'Bureau 102',
        employees: [
          { im: 'MIN.010', CIN: '201234567892', nom: 'RAJAONARISON', prenom: 'Hery', sexe: 'masculin', fonction: 'Responsable Formation', email: 'h.rajaonarison@ministere.gov.mg', phone: '+261 20 22 234 47' },
        ],
      },
    ],
  },
  {
    nom_direction: 'Direction Informatique',
    abreviation: 'DI',
    description: 'Direction en charge des systèmes informatiques et technologies',
    directeur: 'Ing. RAKOTOMANGA Andry',
    directeur_email: 'a.rakotomanga@ministere.gov.mg',
    localisation: 'Bâtiment IT - Rez-de-chaussée',
    services: [
      {
        nom_service: 'Service Développement',
        description: "Développement d'applications métier",
        responsable: 'M. RAZAFINDRAKOTO Lala',
        responsable_email: 'l.razafindrakoto@ministere.gov.mg',
        localisation: 'Bureau IT-01',
        employees: [
          { im: 'MIN.011', CIN: '301234567890', nom: 'RAZAFINDRAKOTO', prenom: 'Lala', sexe: 'masculin', fonction: 'Chef Service Développement', email: 'l.razafindrakoto@ministere.gov.mg', phone: '+261 20 22 345 45' },
          { im: 'MIN.012', CIN: '301234567891', nom: 'RANDRIANARISON', prenom: 'Mino', sexe: 'masculin', fonction: 'Développeur Senior', email: 'm.randrianarison@ministere.gov.mg', phone: '+261 20 22 345 46' },
        ],
      },
      {
        nom_service: 'Service Infrastructure',
        description: 'Gestion infrastructure réseau et serveurs',
        responsable: 'M. RALISON Thierry',
        responsable_email: 't.ralison@ministere.gov.mg',
        localisation: 'Bureau IT-02',
        employees: [
          { im: 'MIN.013', CIN: '301234567892', nom: 'RALISON', prenom: 'Thierry', sexe: 'masculin', fonction: 'Administrateur Système', email: 't.ralison@ministere.gov.mg', phone: '+261 20 22 345 47' },
        ],
      },
      {
        nom_service: 'Service Support Utilisateur',
        description: 'Support technique aux utilisateurs',
        responsable: 'Mme RAHARISOA Noro',
        responsable_email: 'n.raharisoa@ministere.gov.mg',
        localisation: 'Bâtiment IT-03',
        employees: [
          { im: 'MIN.014', CIN: '301234567893', nom: 'RAHARISOA', prenom: 'Noro', sexe: 'féminin', fonction: 'Responsable Support', email: 'n.raharisoa@ministere.gov.mg', phone: '+261 20 22 345 48' },
          { im: 'MIN.015', CIN: '301234567894', nom: 'RAZANAMPARANY', prenom: 'Ravo', sexe: 'masculin', fonction: 'Technicien Support', email: 'r.razanamarany@ministere.gov.mg', phone: '+261 20 22 345 49' },
        ],
      },
    ],
  },
  {
    nom_direction: 'Direction Financière',
    abreviation: 'DAF',
    description: 'Direction en charge de la gestion financière et budgétaire',
    directeur: 'Dr. RANDRIAMALALA Miangaly',
    directeur_email: 'm.randriamalala@ministere.gov.mg',
    localisation: 'Bâtiment Finance - 3ème étage',
    services: [
      {
        nom_service: 'Service Budget',
        description: 'Élaboration et suivi budgétaire',
        responsable: 'M. RAZANATSEHENO Patrick',
        responsable_email: 'p.razanatseheno@ministere.gov.mg',
        localisation: 'Bureau F-301',
        employees: [
          { im: 'MIN.016', CIN: '401234567890', nom: 'RAZANATSEHENO', prenom: 'Patrick', sexe: 'masculin', fonction: 'Chef Service Budget', email: 'p.razanatseheno@ministere.gov.mg', phone: '+261 20 22 456 45' },
          { im: 'MIN.017', CIN: '401234567891', nom: 'RASOANAIVO', prenom: 'Fara', sexe: 'féminin', fonction: 'Analyste Budget', email: 'f.rasoanaivo@ministere.gov.mg', phone: '+261 20 22 456 46' },
        ],
      },
      {
        nom_service: 'Service Comptabilité',
        description: 'Comptabilité générale et analytique',
        responsable: 'Mme RAKOTONIRINA Aina',
        responsable_email: 'a.rakotonirina@ministere.gov.mg',
        localisation: 'Bureau F-302',
        employees: [
          { im: 'MIN.018', CIN: '401234567892', nom: 'RAKOTONIRINA', prenom: 'Aina', sexe: 'féminin', fonction: 'Chef Comptable', email: 'a.rakotonirina@ministere.gov.mg', phone: '+261 20 22 456 47' },
          { im: 'MIN.019', CIN: '401234567893', nom: 'ANDRIANTSOA', prenom: 'Hasina', sexe: 'masculin', fonction: 'Comptable Adjoint', email: 'h.andriantsoa@ministere.gov.mg', phone: '+261 20 22 456 48' },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Authentification Content API (JWT) pour l'espace Demandeur
//
// - crée les rôles métier manquants (demandeur, depositaire, ...) ;
// - accorde à ces rôles (et au rôle « authenticated ») les permissions
//   nécessaires aux demandes : find / findOne / create / update
//   (la suppression et la validation restent réservées aux responsables) ;
// - crée un compte de démonstration Demandeur connectable via /api/auth/local.
// ---------------------------------------------------------------------------
const APP_ROLES = [
  {
    type: 'demandeur',
    name: 'Demandeur',
    description:
      'Exprime les besoins en matériel, consulte et suit ses demandes (aucun droit de validation ni de signature).',
  },
  {
    type: 'depositaire',
    name: 'Dépositaire',
    description: 'Dépositaire : réceptionne, vérifie et valide les entrées (validation Dépositaire).',
  },
  {
    type: 'magasinier',
    name: 'Magasinier',
    description: 'Contrôle le matériel au magasin et suit les sorties.',
  },
  {
    type: 'logistique',
    name: 'Chef logistique',
    description: "Supervise l'approvisionnement et les sorties.",
  },
  {
    type: 'comptable',
    name: 'Comptable',
    description: 'Audite le journal de comptabilité matière et produit les rapports.',
  },
];

// Rôle réel de l'utilisateur connecté (GET /api/session/role). Accordé à TOUS
// les rôles métiers + au rôle `authenticated` : c'est la seule donnée dont
// l'interface a besoin pour ne plus afficher une identité codé en dur qui
// contredirait le jeton. Sans elle, la route répond 403 et le frontend retombe
// sur son repli de démonstration.
//*
// ⚠️ Le périmètre d'une route Content API est construit par Strapi à partir
// du NOM DU DOSSIER de l'API, pas de l'uid du content type
// (`createRouteScopeGenerator('api:' + apiName)`) : le dossier doit donc
// s'appeler `session-role` pour que l'action soit bien
// `api::session-role.session-role.role`. Un dossier `session` produirait
// `api::session.session-role.role` — et un 403 pour tout le monde.
// */
const SESSION_ROLE_ACTION = 'api::session-role.session-role.role';
// Visite guidée de première utilisation : lecture des boutons restants,
// enregistrement d'un bouton vu et réinitialisation (« Revoir la visite »).
// Le contrôleur re-vérifie le rôle et valide l'identifiant du bouton.
const AIDE_ACTIONS = [
  'api::aide.aide.restante',
  'api::aide.aide.vu',
  'api::aide.aide.autoVue',
  'api::aide.aide.reinitialiser',
];
const SESSION_USERS_ACTION = 'api::session-role.session-role.users';
// Création et modification d'un compte : réservées à l'administrateur.
const SESSION_USERS_WRITE_ACTIONS = [
  'api::session-role.session-role.createUser',
  'api::session-role.session-role.updateUser',
  'api::session-role.session-role.deleteUser',
];

// Paramètres système (single type) : LECTURE pour tous les profils connectés
// (l'écran affiche les valeurs en base), ÉCRITURE réservée au rôle « admin ».
// Le contrôleur re-vérifie le rôle : la permission ne suffit pas à elle seule.
const PARAMETRES_LECTURE_ACTION = 'api::parametre-systeme.parametre-systeme.find';
const PARAMETRES_ECRITURE_ACTION = 'api::parametre-systeme.parametre-systeme.update';

// Changement de SON PROPRE mot de passe (route native users-permissions),
// utilisé par l'écran Paramètres → section Sécurité. Les rôles métier créés
// par l'application n'ont pas cette permission par défaut : sans elle, la
// route répond 403 même avec un jeton valide.
const CHANGE_PASSWORD_ACTION = 'plugin::users-permissions.auth.changePassword';

const DEMAND_ACTIONS = [
  'api::demande.demande.find',
  'api::demande.demande.findOne',
  'api::demande.demande.create',
  'api::demande.demande.update',
  'plugin::users-permissions.user.me',
  SESSION_ROLE_ACTION,
  'api::session-role.session-role.changeOwnPassword',
  // Flux SSE de notifications push en temps réel (EventSource, JWT en query param).
  'api::notification.notification.stream',
];

// ---------------------------------------------------------------------------
// Étape 2 « Décision » : le Dépositaire comptable approuve (quantités
// ajustables) ou rejette (motif obligatoire) une demande.
//
// Ces permissions ouvrent les ROUTES ; le contrôle métier (rôle exact,
// statut « en_attente », stock re-vérifié, motif non vide) est appliqué dans
// le contrôleur. Elles ne sont accordées qu'au rôle « depositaire » (et à
// l'administrateur applicatif) : le Demandeur, le magasinier, le logistique
// et le comptable n'ont AUCUN droit de décision.
// ---------------------------------------------------------------------------
const DEMANDE_DECISION_ACTIONS = [
  'api::demande.demande.approuver',
  'api::demande.demande.rejeter',
  // Étape 3 « Ordre de sortie » : création de l'ordre depuis la demande
  // approuvée (préremplissage + unicité contrôlés par le serveur).
  'api::demande.demande.creerOrdre',
];
const ROLES_DECISION = ['depositaire'];

// ---------------------------------------------------------------------------
// Entrées : permissions des endpoints de la validation (signature du dépositaire).
// La signature proprement dite est de toute façon contrôlée par rôle dans le
// contrôleur (un Demandeur ne peut jamais signer) ; ici on accorde seulement
// l'accès aux routes custom et à la lecture des fournisseurs / matériaux.
// ---------------------------------------------------------------------------
const ENTREE_SIGN_ACTIONS = [
  // Lecture des entrées : find/findOne sont désormais authentifiés (routes
  // déclarées sans `auth: false` pour que le sanitizer préserve les
  // relations lignes/fournisseur) -> il faut accorder la permission.
  'api::entree.entree.find',
  'api::entree.entree.findOne',
  // Lecture des lignes : le sanitizer Content-API ne peuplerait la relation
  // `lignes` que si le rôle peut lire le content-type cible.
  'api::entree-ligne.entree-ligne.find',
  'api::entree-ligne.entree-ligne.findOne',
  'api::entree.entree.createComplete',
  'api::entree.entree.sign',
  'api::entree.entree.reject',
  // Saisie des articles d'une pièce reçue sans lignes (écran magasinier).
  'api::entree.entree.ajouterLignes',
  'api::fournisseur.fournisseur.find',
  'api::fournisseur.fournisseur.findOne',
  'api::material.material.find',
  'api::material.material.findOne',
  // Saisie d'une entrée : quand l'utilisateur déclare « c'est un nouvel
  // article », la fiche material est créée SUR-LE-CHAMP depuis le frontend
  // (POST /api/materials) — sinon la ligne resterait en désignation libre.
  // Jamais automatique : l'appel n'a lieu qu'après confirmation explicite.
  'api::material.material.create',
  'api::category.category.find',
  'api::direction.direction.find',
  'api::service.service.find',
  'api::mouvement.mouvement.find',
];

// ---------------------------------------------------------------------------
// Transferts : permissions des endpoints de validation.
// Le circuit compte 3 signatures (Responsable du transfert, Dépositaire,
// Logistique) — 4 pour les anciens enregistrements qui portent encore des
// chefs de service. La signature est contrôlée par rôle DANS LE CONTRÔLEUR :
//   1/3 réservée au créateur (y compris un Demandeur), 2/3 dépositaire,
//   3/3 logistique.
// ---------------------------------------------------------------------------
const TRANSFERT_ACTIONS = [
  'api::transfert.transfert.createComplete',
  'api::transfert.transfert.sign',
];

// Lecture des transferts : routes AUTHENTIFIÉES (le contrôleur applique le
// périmètre « transfert de direction » pour un Demandeur) → la permission de
// lecture doit être accordée explicitement à chaque profil.
const TRANSFERT_LECTURE_ACTIONS = [
  'api::transfert.transfert.find',
  'api::transfert.transfert.findOne',
];

// Rôles habilités à créer / signer / rejeter une entrée (jamais le Demandeur).
const ROLES_SIGNATAIRES = ['depositaire', 'magasinier', 'logistique', 'comptable'];

// ---------------------------------------------------------------------------
// Téléversement des photos des pièces jointes d'une entrée.
// `POST /api/upload` est la route content-api du plugin upload ; l'uid de la
// permission est dérivé du NOM DU CONTRÔLEUR, pas du content-type : le
// contrôleur s'appelle `content-api` et son action `upload`, d'où
// `plugin::upload.content-api.upload` (`registerAPIsActions` de @strapi/core
// construit `plugin::<nom>.content-api.<action>`).
// `plugin::upload.content-api.find` est nécessaire en plus pour que le
// sanitizer puisse peupler le champ média `photos` à la relecture des lignes.
// ATTENTION : `syncPermissions()` du plugin users-permissions SUPPRIME au boot
// toute permission absente de la liste des actions des contrôleurs ; il faut
// donc les créer ici (dans le bootstrap), toute insertion manuelle en base
// disparaît au redémarrage.
// ---------------------------------------------------------------------------
const UPLOAD_ACTIONS = [
  'plugin::upload.content-api.upload',
  'plugin::upload.content-api.find',
];

// ---------------------------------------------------------------------------
// Reddition de compte : lecture seule des rapports (recapitulation, etat
// appreciatif, inventaire, grand-livre, bordereau) + CRUD de l'ouverture
// d'exercice (stock initial par nomenclature). Réservé aux profils
// dépositaire / comptable / logistique (contrôle aussi dans le contrôleur
// via utils/rapportsGuard.js).
// ---------------------------------------------------------------------------
const RAPPORT_ACTIONS = [
  'api::rapport.rapport.statistiques',
  'api::rapport.rapport.recapitulation',
  'api::rapport.rapport.recapitulations',
  'api::rapport.rapport.etatAppreciatif',
  'api::rapport.rapport.inventaire',
  'api::rapport.rapport.grandLivre',
  'api::rapport.rapport.bordereau',
];

// Export officiel du Journal comptable (PDF / Excel). Les routes sont
// authentifiées : sans ces permissions, Strapi répond 403 AVANT d'entrer dans
// le contrôleur (le guard de rôle ne serait jamais atteint). Le magasinier
// consulte le journal, il exporte donc aussi.
const JOURNAL_EXPORT_ACTIONS = [
  'api::rapport.rapport.journalPdf',
  'api::rapport.rapport.journalXlsx',
];

const OUVERTURE_ACTIONS = [
  'api::ouverture-exercice.ouverture-exercice.find',
  'api::ouverture-exercice.ouverture-exercice.findOne',
  'api::ouverture-exercice.ouverture-exercice.create',
  'api::ouverture-exercice.ouverture-exercice.update',
  'api::ouverture-exercice.ouverture-exercice.delete',
];

const ROLES_RAPPORTS = ['depositaire', 'comptable', 'logistique'];
const ROLES_JOURNAL_EXPORT = [
  'depositaire',
  'comptable',
  'logistique',
  'magasinier',
];
const ROLES_SORTIE_DISTRIBUTION = ['depositaire', 'magasinier', 'logistique', 'comptable'];

// ---------------------------------------------------------------------------
// Demandeur : il peut ENREGISTRER une entrée (elle démarre « En attente »,
// 0/3 signatures) et consulter les données de référence du formulaire,
// mais JAMAIS signer ni rejeter (contrôlé aussi dans le contrôleur).
//
// La lecture des entrées (`find` / `findOne`) lui est accordée pour consulter
// les réceptions de sa direction. Ces routes restent authentifiées afin que
// Strapi résolve l'utilisateur et conserve les relations peuplées. Le
// contrôleur restreint les résultats aux directions du département du profil
// connecté (voir api/entree/controllers/entree.js).
// ---------------------------------------------------------------------------
const DEMANDEUR_ENTREE_ACTIONS = [
  'api::entree.entree.createComplete',
  'api::entree.entree.find',
  'api::entree.entree.findOne',
  // Lecture des lignes : sans ces permissions le sanitizer ne peuplerait pas
  // la relation `lignes` (les entrées seraient affichées sans articles).
  'api::entree-ligne.entree-ligne.find',
  'api::entree-ligne.entree-ligne.findOne',
  'api::fournisseur.fournisseur.find',
  'api::fournisseur.fournisseur.findOne',
  'api::material.material.find',
  'api::material.material.findOne',
  'api::category.category.find',
  'api::direction.direction.find',
  'api::service.service.find',
  'api::mouvement.mouvement.find',
];

// ---------------------------------------------------------------------------
// Sorties : permissions de LECTURE du circuit (étape 1 : lecture seule).
//
// Les routes find / findOne de /api/sorties sont désormais AUTHENTIFIÉES
// (elles ne déclarent plus `auth: false`) : sans permission, tout profil
// recevrait 403. Les listes des ENTRÉES (ENTREE_SIGN_ACTIONS /
// DEMANDEUR_ENTREE_ACTIONS) restent inchangées — voici leur équivalent
// dédié aux sorties.
//
// Les lectures de `sortie-ligne`, `material`, `category`, `direction`,
// `service` et `demande` sont nécessaires pour que le sanitizer Content-API
// conserve les relations de la réponse (`lignes`, `direction`, `service`,
// `demande`) demandées par fetchSorties(). Seules les permissions MANQUANTES
// sont réellement créées : l'accordement est recalculé à chaque exécution du
// bloc (voir 2septies) pour ne jamais dupliquer une permission déjà ouverte
// par DEMAND_ACTIONS ou les listes d'entrées.
//
// ⚠️ `demande.demandeur` N'EST PAS ouvert ici : le sanitizer ne conserverait
// ce champ (utilisateur) que si le rôle pouvait lire
// `plugin::users-permissions.user`, ce qui ouvrirait la liste de TOUS les
// utilisateurs. La relation `demandeur` sera donc retirée des réponses —
// signalé dans le rapport d'étape. Le filtrage « demandeur », lui, ne passe
// PAS par le sanitizer (il est appliqué via le document service).
// ---------------------------------------------------------------------------
const SORTIE_READ_ACTIONS = [
  'api::sortie.sortie.find',
  'api::sortie.sortie.findOne',
  // Distribution (GET /sorties/distributions) : la liste des sorties dont le
  // stock est DÉJÀ débité (statut validee / sortie_effectuee) qui alimente
  // l'écran Distribution. Sans cette action, la route existante renvoyait
  // 403 à TOUS les rôles (route morte) — accordée en lecture seule, comme le
  // reste de la liste.
  'api::sortie.sortie.findDistributions',
  // Piste d'audit (GET /sorties/:documentId/mouvements) : liste des mouvements
  // de traçage d'une sortie, preuve d'audit du mouvement « Remise au détenteur ».
  'api::sortie.sortie.findMouvements',
  // Lecture des lignes : sans elles le sanitizer ne peuplerait pas `lignes`
  // (les sorties seraient affichées sans articles).
  'api::sortie-ligne.sortie-ligne.find',
  'api::sortie-ligne.sortie-ligne.findOne',
  // Données de référence peuplées par fetchSorties().
  'api::material.material.find',
  'api::material.material.findOne',
  'api::category.category.find',
  'api::direction.direction.find',
  'api::service.service.find',
  'api::demande.demande.find',
  'api::demande.demande.findOne',
];

// Tous les profils métier lisent aujourd'hui les sorties (les routes étaient
// publiques) : le Demandeur, lui, ne voit plus que SES sorties — isolation
// assuré côté contrôleur (api/sortie/controllers/sortie.js).
const ROLES_LECTURE_SORTIE = [
  'demandeur',
  'depositaire',
  'magasinier',
  'logistique',
  'comptable',
];

// ---------------------------------------------------------------------------
// Organigramme (lecture seule) : employés.
//
// L'écran Distribution (formulaire « Distribuer un équipement ») doit
// afficher les VRAIS employés de la base pour choisir le bénéficiaire, et
// l'écran Départements peuple `services.employees` via
// GET /api/directions?populate[services][populate]=employees. Le sanitizer
// Content-API retire ce peuplement tant que le rôle ne possède pas
// `api::employee.employee.find` : sans cette permission, la liste des
// employés était vide (403) pour tous les profils métier.
// Lecture STRICTE : aucune action d'écriture sur les employés.
// ---------------------------------------------------------------------------
const ORGANIGRAMME_READ_ACTIONS = [
  'api::employee.employee.find',
  'api::employee.employee.findOne',
];

// ---------------------------------------------------------------------------
// Sorties (étape 2) : création d'un ordre de sortie via POST
// /api/sorties/create-complete.
//
// Le contrôleur le restreint SEUL au profil « dépositaire » (getRoleCode).
// L'accordement ne concerne donc QUE les rôles qui voyagent sur les routes de
// signature des entrées (qui sont eux-mêmes les seuls à se connecter sur ces
// opérations) : dépositaire, magasinier, logistique et comptable. Le Demandeur
// ne reçoit JAMAIS `createComplete`. Les listes d'ENTRÉES (ENTREE_SIGN_ACTIONS
// / DEMANDEUR_ENTREE_ACTIONS) sont conservées telles quelles : voici leur
// équivalent dédié aux sorties.
//
// `createComplete` est ajouté aux rôles qui possèdent déjà l'accès aux routes
// de signature (ENTREE_SIGN_ACTIONS) — les mêmes, pas de nouveau périmètre.
// ---------------------------------------------------------------------------
const SORTIE_CREATE_ACTIONS = [
  'api::sortie.sortie.createComplete',
];

// ---------------------------------------------------------------------------
// Sorties (étape 3) : signatures (magasinier, dépositaire) et rejet —
// POST /api/sorties/:documentId/sign et /api/sorties/:documentId/reject.
//
// Accordées UNIQUEMENT aux rôles du circuit de signature : magasinier,
// dépositaire et logistique — ni le Demandeur (qui n'a jamais le droit de
// valider ni de rejeter), ni le Comptable. La signature proprement dite est
// de toute façon contrôlée par rôle dans le contrôleur ; ici on n'accorde
// que l'accès aux routes. À l'étape 4, la signature logistique et la baisse
// atomique du stock sont en place — sans toucher aux listes d'ENTRÉES.
// ---------------------------------------------------------------------------
const SORTIE_SIGN_ACTIONS = [
  'api::sortie.sortie.sign',
  'api::sortie.sortie.reject',
];

const ROLES_SIGNATURE_SORTIE = ['magasinier', 'depositaire', 'logistique'];

// ---------------------------------------------------------------------------
// Sorties (étape 5) : remise au détenteur —
// POST /api/sorties/:documentId/remise.
//
// Accordée UNIQUEMENT aux rôles magasinier et dépositaire — ni le
// Demandeur, ni le Comptable, ni le logistique. La remise proprement dite est
// contrôlée par rôle dans le contrôleur ; ici on n'accorde que l'accès à la route.
// ---------------------------------------------------------------------------
const SORTIE_REMISE_ACTIONS = [
  'api::sortie.sortie.remise',
];

const ROLES_REMISE_SORTIE = ['magasinier', 'depositaire'];

// ---------------------------------------------------------------------------
// Remise au détenteur : création et lecture des remises —
// Accordée aux rôles Demandeur et Dépositaire (le contrôleur accepte les deux).
// Le contrôleur vérifie en outre l'appropriation par direction.
// ---------------------------------------------------------------------------
const REMISE_DETENTEUR_ACTIONS = [
  'api::remise-detenteur.remise-detenteur.find',
  'api::remise-detenteur.remise-detenteur.findOne',
  'api::remise-detenteur.remise-detenteur.create',
];

const REMISE_DETENTEUR_LIGNE_ACTIONS = [
  'api::remise-detenteur-ligne.remise-detenteur-ligne.find',
  'api::remise-detenteur-ligne.remise-detenteur-ligne.findOne',
];

const ROLES_REMISE_DETENTEUR = ['demandeur', 'depositaire'];

// ---------------------------------------------------------------------------
// Réception physique : création et lecture des réceptions physiques —
// Accordée UNIQUEMENT au rôle Demandeur (dépositaire de direction).
// Le contrôleur vérifie en outre l'appropriation par direction.
// ---------------------------------------------------------------------------
const RECEPTION_PHYSIQUE_ACTIONS = [
  'api::reception-physique.reception-physique.find',
  'api::reception-physique.reception-physique.findOne',
  'api::reception-physique.reception-physique.create',
];

// Lecture seule : `create` reste réservé aux rôles Demandeur/Dépositaire
// (contrôle métier dans le contrôleur, voir isDemandeur()).
const RECEPTION_PHYSIQUE_READ_ACTIONS = RECEPTION_PHYSIQUE_ACTIONS.filter(
  (action) => !action.endsWith('.create')
);

// ---------------------------------------------------------------------------
// Notification Outbox : lecture des notifications de l'utilisateur connecté.
//
// Chaque utilisateur peut lire ses propres notifications outbox (filtrées par
// recipientId dans le contrôleur). Accordé à tous les rôles métier + l'admin
// applicatif. Le rôle `public` n'y a pas accès.
// ---------------------------------------------------------------------------
const NOTIFICATION_OUTBOX_ACTIONS = [
  'api::notification-outbox.notification-outbox.find',
];

const ROLES_NOTIFICATION_OUTBOX = [
  'demandeur',
  'depositaire',
  'magasinier',
  'logistique',
  'comptable',
];

// ---------------------------------------------------------------------------
// Assistant IA : chat et historique des conversations. Réservé aux profils
// connectés — aucune route publique. Les conversations sont filtrées par
// utilisateur dans le contrôleur.
// ---------------------------------------------------------------------------
const ASSISTANT_ACTIONS = [
  'api::assistant.assistant.chat',
  'api::assistant.assistant.aides',
  'api::assistant.assistant.suggestions',
  'api::assistant.assistant.conversations',
  'api::assistant.assistant.conversation',
  'api::assistant.assistant.supprimerConversation',
];

// ---------------------------------------------------------------------------
// Réception physique : création de réception et de lignes de réception.
// Réservée au rôle « depositaire » (contrôle aussi dans le contrôleur).
// ---------------------------------------------------------------------------
const RECEPTION_ACTIONS = [
  'api::reception.reception.create',
  'api::reception.reception.find',
  'api::reception.reception.findOne',
  'api::reception-ligne.reception-ligne.create',
];

const ROLES_RECEPTION = ['depositaire'];

// ---------------------------------------------------------------------------
// Anomalies de réception : déclaration et résolution. Réservée au rôle
// « depositaire » (contrôle aussi dans le contrôleur).
// ---------------------------------------------------------------------------
const ANOMALIE_ACTIONS = [
  'api::anomalie.anomalie.create',
  'api::anomalie.anomalie.find',
  'api::anomalie.anomalie.findOne',
  'api::anomalie.anomalie.resolve',
];

const ROLES_ANOMALIE = ['depositaire'];

// ---------------------------------------------------------------------------
// Journal d'action des anomalies : lecture seule. Réservée au rôle
// « depositaire » (contrôle aussi dans le contrôleur).
// ---------------------------------------------------------------------------
const JOURNAL_ACTION_ACTIONS = [
  'api::journal-action.journal-action.find',
];

const ROLES_JOURNAL_ACTION = ['depositaire'];


const DEMO_DEMANDEUR = {
  username: 'Randriamampionona Tolotra',
  email: 'tolotra.randria@mtefop.gov.mg',
  password: 'demandeur123',
  provider: 'local',
  confirmed: true,
  blocked: false,
  // Le libellé doit correspondre à l'organigramme RÉEL : c'est lui qui
  // détermine la direction ET le service portés par les demandes du compte
  // (« DRH » / « Service Gestion Personnel »). Un libellé approchant
  // (« Service du Personnel ») ne résolvait vers aucun service : la demande
  // était enregistrée sans service.
  department: 'DRH - Service Gestion Personnel',
  fonction: 'Chargé du personnel',
};

// Comptes de démonstration des signataires de la validation à 3 signatures
const DEMO_SIGNATAIRES = [
  {
    username: 'Rakotomalala Hery',
    email: 'hery.rakoto@mtefop.gov.mg',
    password: 'depositaire123',
    department: 'DAF - Service Comptabilité Matière',
    fonction: 'Dépositaire',
    roleType: 'depositaire',
  },
  {
    username: 'Andriamampianina Fara',
    email: 'fara.andriam@mtefop.gov.mg',
    password: 'magasinier123',
    department: 'DAF - Magasin & Entrepôt',
    fonction: 'Magasinier',
    roleType: 'magasinier',
  },
  {
    username: 'Razafindrakoto Tojo',
    email: 'tojo.razaf@mtefop.gov.mg',
    password: 'logistique123',
    department: 'DAF - Direction Logistique',
    fonction: 'Chef logistique',
    roleType: 'logistique',
  },
];

// Comptes de démonstration que l'INTERFACE propose et qui doivent exister
// côté Strapi : sans eux, `POST /api/auth/local` échoue, AUCUN jeton n'est
// délivré et toutes les lectures de l'application se font en ANONYME (le
// stock, les entrées, les sorties…). Le rôle `admin` est créé au boot
// (voir ensureAuthSetup) ; il ne figure pas dans APP_ROLES, qui ne liste que
// les rôles MÉTIER.
const DEMO_COMPLEMENTS = [
  {
    username: 'Marie RAKOTO',
    email: 'm.rakoto@ministere.gov.mg',
    password: 'admin123',
    department: 'Administration Centrale',
    fonction: 'Responsable Comptabilité Matière (Admin)',
    roleType: 'admin',
  },
  {
    username: 'Ravaomanana Nirina',
    email: 'nirina.ravao@mtefop.gov.mg',
    password: 'comptable123',
    department: 'DAF - Service Budget',
    fonction: 'Chef Comptable',
    roleType: 'comptable',
  },
  {
    // Demandeur de niveau DIRECTION : son compte doit pointer vers une
    // DIRECTION de l'organigramme (le service est à null). Le service racine
    // n'existe pas dans l'organigramme réel : on retient la Direction
    // Logistique, seule direction porteuse du service « Comptabilité Matière ».
    username: 'Rakotoson Jean',
    email: 'jean.rakoto@mtefop.gov.mg',
    password: 'direction123',
    department: 'Direction Logistique',
    fonction: 'Directeur (demande au niveau direction)',
    roleType: 'demandeur',
  },
];

async function ensureAuthSetup(strapi) {
  const roleQuery = strapi.db.query('plugin::users-permissions.role');
  const permQuery = strapi.db.query('plugin::users-permissions.permission');
  const userQuery = strapi.db.query('plugin::users-permissions.user');

  // 1) Rôles métier
  const roles = {};
  for (const def of APP_ROLES) {
    let role = await roleQuery.findOne({ where: { type: def.type } });
    if (!role) {
      role = await roleQuery.create({ data: def });
      strapi.log.info(`[auth] Rôle « ${def.type} » créé.`);
    }
    roles[def.type] = role;
  }
  const authenticated = await roleQuery.findOne({ where: { type: 'authenticated' } });

  // 1bis) Rôle « admin » APPLICATIF (Administration Centrale).
  //
  // L'interface propose un compte « Administration Centrale » (profil admin)
  // qui n'appartenait à AUCUN rôle Strapi : la connexion échouait, AUCUN
  // jeton n'était délivré, et la lecture du stock se faisait donc en ANONYME
  // (sans garantie d'origine). On lui crée un rôle Strapi dédié — et non le
  // rôle `authenticated`, que l'interface ne reconnaît pas comme rôle métier
  // connu (elle retomberait alors sur son compte de démonstration local) —
  // avec le même périmètre que `authenticated`.
  let roleAdmin = await roleQuery.findOne({ where: { type: 'admin' } });
  if (!roleAdmin) {
    roleAdmin = await roleQuery.create({
      data: {
        type: 'admin',
        name: 'Administrateur',
        description:
          "Administration centrale : accès complet aux écrans de l'application.",
      },
    });
    strapi.log.info('[auth] Rôle « admin » créé.');
  }
  roles.admin = roleAdmin;
  // Rôles « administrateur » : le rôle `authenticated` de Strapi et le rôle
  // `admin` applicatif partagent le même périmètre.
  const rolesAdministrateur = [roles.admin, authenticated].filter(Boolean);

  // 2) Permissions Content API (une ligne = une permission accordée)
  const targetRoles = [
    ...Object.values(roles),
    ...(authenticated ? [authenticated] : []),
  ];
  const existing = await permQuery.findMany({ populate: ['role'] });
  const accordees = new Set(
    existing.map(
      (p) => `${p.role ? p.role.type || p.role.code : ''}:${p.action}`
    )
  );
  for (const role of targetRoles) {
    for (const action of DEMAND_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  if (roles.admin) {
    for (const action of [SESSION_USERS_ACTION, ...SESSION_USERS_WRITE_ACTIONS]) {
      const cle = `admin:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roles.admin.id } });
      accordees.add(cle);
    }
    // Création d'une direction depuis l'espace admin : action custom
    // `createDirection` (le contrôleur vérifie aussi le rôle admin).
    const actionDirection = 'api::direction.direction.createDirection';
    const cleDirection = `admin:${actionDirection}`;
    if (!accordees.has(cleDirection)) {
      await permQuery.create({
        data: { action: actionDirection, role: roles.admin.id },
      });
      accordees.add(cleDirection);
    }
    const actionUpdateDirection = 'api::direction.direction.updateDirection';
    const cleUpdateDirection = `admin:${actionUpdateDirection}`;
    if (!accordees.has(cleUpdateDirection)) {
      await permQuery.create({
        data: { action: actionUpdateDirection, role: roles.admin.id },
      });
      accordees.add(cleUpdateDirection);
    }
  }

  // 2ter) Visite guidée : les trois routes sont ouvertes à tous les profils
  // connectés. Le filtrage par rôle est fait dans le contrôleur à partir du
  // rôle réellement lu en base.
  for (const role of [...targetRoles, roles.admin].filter(Boolean)) {
    for (const action of AIDE_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2quater) Paramètres système : lecture accordée à tous les profils connus,
  // écriture au seul rôle « admin ». La ligne unique est créée juste après
  // (ensureParametresSysteme) pour que la lecture ne renvoie jamais 404.
  for (const role of [...targetRoles, roles.admin].filter(Boolean)) {
    {
      const cle = `${role.type}:${CHANGE_PASSWORD_ACTION}`;
      if (!accordees.has(cle)) {
        await permQuery.create({ data: { action: CHANGE_PASSWORD_ACTION, role: role.id } });
        accordees.add(cle);
      }
    }
    const actions =
      role.type === 'admin'
        ? [PARAMETRES_LECTURE_ACTION, PARAMETRES_ECRITURE_ACTION]
        : [PARAMETRES_LECTURE_ACTION];
    for (const action of actions) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2bis) Permissions « Décision de demande » (étape 2) : routes custom
  // d'approbation et de rejet, accordées au seul rôle « depositaire ».
  for (const type of ROLES_DECISION) {
    const role = roles[type];
    if (!role) continue;
    for (const action of DEMANDE_DECISION_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  for (const role of rolesAdministrateur) {
    for (const action of DEMANDE_DECISION_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2ter) Permissions « Entrées » : routes custom + lecture des données
  // de référence, accordées uniquement aux rôles signataires.
  for (const type of ROLES_SIGNATAIRES) {
    const role = roles[type];
    if (!role) continue;
    for (const action of ENTREE_SIGN_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  // 2ter) Le Demandeur peut enregistrer une entrée (statut « En attente »
  // initial, non signée) mais ne reçoit JAMAIS les permissions
  // `sign` ni `reject` : la validation reste réservée aux responsables.
  const roleDemandeur = roles['demandeur'];
  if (roleDemandeur) {
    for (const action of DEMANDEUR_ENTREE_ACTIONS) {
      const cle = `${roleDemandeur.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDemandeur.id } });
      accordees.add(cle);
    }
  }
  // 2quater) Permissions « Transferts » : routes custom de création et de
  // validation, accordées aux rôles signataires. Le Demandeur peut créer un
  // transfert (dont il est le Responsable du transfert 1/3) et signe la 1/3
  // sur SA SEULE création : la permission `sign` lui est donc accordée, le
  // contrôleur refusant toute autre signature (2/3 dépositaire, 3/3
  // logistique).
  const DEMANDEUR_TRANSFERT_ACTIONS = [
    'api::transfert.transfert.createComplete',
    'api::transfert.transfert.sign',
  ];
  // Lecture : tous les profils connus (les transferts sont visibles dans les
  // pages Sorties / Transferts / Mini-journal).
  for (const role of [...Object.values(roles), authenticated].filter(Boolean)) {
    for (const action of TRANSFERT_LECTURE_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  for (const type of ROLES_SIGNATAIRES) {
    const role = roles[type];
    if (!role) continue;
    for (const action of TRANSFERT_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  if (roleDemandeur) {
    for (const action of DEMANDEUR_TRANSFERT_ACTIONS) {
      const cle = `${roleDemandeur.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDemandeur.id } });
      accordees.add(cle);
    }
  }

  // 2quinquies) Permissions « Téléversement des photos » :POST /api/upload
  // (pièces jointes des lignes d'entrée) et lecture des fichiers, accordées
  // aux rôles signataires — sans quoi la certification magasinier se termine
  // par un 403 et les photos ne sont jamais enregistrées.
  for (const type of ROLES_SIGNATAIRES) {
    const role = roles[type];
    if (!role) continue;
    for (const action of UPLOAD_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  for (const role of rolesAdministrateur) {
    for (const action of UPLOAD_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  // Lecture SEULE des fichiers téléversés pour TOUS les rôles métier (y
  // compris Demandeur) : sans `plugin::upload.content-api.find`, le sanitizer
  // Content-API retire le champ media `photos` des réponses et la photo de
  // référence d'une fiche matériel n'apparaît jamais (Équipements, Fiche de
  // stock) pour les profils non signataires. L'écriture (`content-api.upload`)
  // reste réservée ci-dessus aux rôles habilités.
  for (const def of APP_ROLES) {
    const role = roles[def.type];
    if (!role) continue;
    const action = 'plugin::upload.content-api.find';
    const cle = `${def.type}:${action}`;
    if (accordees.has(cle)) continue;
    await permQuery.create({ data: { action, role: role.id } });
    accordees.add(cle);
  }
  // L'admin APPLICATIF (hors APP_ROLES) lit aussi les fichiers téléversés :
  // sans cela, le sanitizer Content-API retire le champ media `photos` des
  // fiches matériel et l'écran Équipements les affiche sans vignette.
  if (roles.admin) {
    const action = 'plugin::upload.content-api.find';
    const cle = `admin:${action}`;
    if (!accordees.has(cle)) {
      await permQuery.create({ data: { action, role: roles.admin.id } });
      accordees.add(cle);
    }
  }

  // 2sexies) Permissions « Reddition de compte » : rapports (lecture) et
  // ouverture d'exercice (CRUD du stock initial), accordées aux rôles
  // dépositaire / comptable / logistique. Le Demandeur n'y a jamais accès.
  for (const type of ROLES_RAPPORTS) {
    const role = roles[type];
    if (!role) continue;
    for (const action of [...RAPPORT_ACTIONS, ...OUVERTURE_ACTIONS]) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  for (const role of rolesAdministrateur) {
    for (const action of [...RAPPORT_ACTIONS, ...OUVERTURE_ACTIONS]) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2sexies bis) Permissions « Export du journal comptable » : PDF et Excel
  // officiels, générés côté serveur depuis la base. Accordées aux profils qui
  // consultent le journal (dont le magasinier) et aux administrateurs.
  for (const type of ROLES_JOURNAL_EXPORT) {
    const role = roles[type];
    if (!role) continue;
    for (const action of JOURNAL_EXPORT_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  for (const role of rolesAdministrateur) {
    for (const action of JOURNAL_EXPORT_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // L'admin (rôle authenticated créé par Strapi) garde un accès complet via
  // l'interface d'administration ; on lui accorde aussi les routes custom.
  for (const role of rolesAdministrateur) {
    for (const action of [...ENTREE_SIGN_ACTIONS, ...TRANSFERT_ACTIONS]) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2septies) Permissions « Sorties » (étape 1 : LECTURE SEULE). Accordées
  // à tous les rôles métier — dont le Demandeur, dont la vue est restreinte à
  // SES sorties côté contrôleur (api/sortie/controllers/sortie.js). La liste
  // ne contient AUCUNE action d'écriture.
  for (const type of ROLES_LECTURE_SORTIE) {
    const role = roles[type];
    if (!role) continue;
    for (const action of SORTIE_READ_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2septies ter) LECTURE DES SORTIES pour l'admin APPLICATIF.
  //
  // Le rôle `admin` (« Administration Centrale ») lisait déjà les ENTRÉES
  // (bloc précédent) mais pas les SORTIES : `GET /api/sorties` lui renvoyait
  // 403 et l'écran Distribution / la cloche des ordres restaient vides pour ce
  // profil. Seules des permissions de LECTURE sont accordées — aucune
  // écriture, aucune signature.
  //
  // Le rôle `authenticated` de Strapi n'est volontairement PAS concerné : il
  // regrouperait TOUT utilisateur connecté, y compris un profil qui ne doit
  // pas voir les sorties d'autrui.
  if (roles.admin) {
    for (const action of SORTIE_READ_ACTIONS) {
      const cle = `admin:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roles.admin.id } });
      accordees.add(cle);
    }
  }

  // 2septies bis) Permissions « Sorties distributions » (liste de distribution) :
  // Accordées aux rôles dépositaire, magasinier, logistique et comptable.
  // Le Demandeur n'a pas accès (retourne 403, géré dans le contrôleur).
  for (const type of ROLES_SORTIE_DISTRIBUTION) {
    const role = roles[type];
    if (!role) continue;
    for (const action of ['api::sortie.sortie.findDistributions']) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2septies bis) Organigramme en LECTURE (employés) : mêmes rôles que la
  // lecture des sorties + le rôle « authenticated ». Indispensable au
  // formulaire de distribution (choix du bénéficiaire réel) et au peuplement
  // `services.employees` de l'écran Départements.
  for (const type of ROLES_LECTURE_SORTIE) {
    const role = roles[type];
    if (!role) continue;
    for (const action of ORGANIGRAMME_READ_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  for (const role of rolesAdministrateur) {
    for (const action of ORGANIGRAMME_READ_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2septies ter) LECTURE PUBLIQUE DU STOCK (uniquement `material.find` /
  // `material.findOne`) : le stock est un catalogue de référence (désignation,
  // quantité, catégorie, statut) que l'écran « Demande » doit pouvoir
  // proposer à un profil connecté en mode démonstration — c'est-à-dire SANS
  // jeton Strapi. Sans cette lecture, le demandeur ne peut pas choisir de
  // matériel réel et l'écran annonce un stock vide alors qu'il en existe.
  //
  // AUCUNE permission d'écriture n'est accordée au rôle `public` : le stock
  // reste modifiable uniquement par les rôles habilités (et le garde-fou
  // `roleGuard` continue d'interdire l'écriture au demandeur).
  const rolePublic = await roleQuery.findOne({ where: { type: 'public' } });
  if (rolePublic) {
    for (const action of [
      'api::material.material.find',
      'api::material.material.findOne',
    ]) {
      const cle = `public:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: rolePublic.id } });
      accordees.add(cle);
    }
  }

  // 2octies) Création d'un ordre de sortie (étape 2) : les rôles qui
  // possèdent déjà l'accès aux routes de signature des entrées — même
  // périmètre, aucune nouvelle liste de rôles.
  for (const type of ROLES_SIGNATAIRES) {
    const role = roles[type];
    if (!role) continue;
    for (const action of SORTIE_CREATE_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2nonies) Signatures et rejet d'une sortie (étape 3) : accordées
  // UNIQUEMENT aux rôles magasinier / dépositaire / logistique — ni le
  // Demandeur, ni le Comptable (le Demandeur ne peut jamais signer ni
  // rejeter ; c'est en outre vérifié dans le contrôleur).
  for (const type of ROLES_SIGNATURE_SORTIE) {
    const role = roles[type];
    if (!role) continue;
    for (const action of SORTIE_SIGN_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2douzaines) Remise d'une sortie (étape 5) : accordée
  // UNIQUEMENT aux rôles magasinier / dépositaire — ni le Demandeur,
  // ni le Comptable, ni le logistique (le Demandeur ne peut jamais effectuer
  // de remise ; c'est en outre vérifié dans le contrôleur).
  for (const type of ROLES_REMISE_SORTIE) {
    const role = roles[type];
    if (!role) continue;
    for (const action of SORTIE_REMISE_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2treize bis) Permissions « Réception physique » : accordées
  // aux rôles Demandeur et Dépositaire (le contrôleur accepte les deux,
  // voir isDemandeur() dans api/reception-physique/controllers/reception-physique.js).
  // Le contrôleur vérifie en outre l'appropriation par direction.
  if (roleDemandeur) {
    for (const action of RECEPTION_PHYSIQUE_ACTIONS) {
      const cle = `${roleDemandeur.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDemandeur.id } });
      accordees.add(cle);
    }
  }
  const roleDepositaire = roles['depositaire'];
  if (roleDepositaire) {
    for (const action of RECEPTION_PHYSIQUE_ACTIONS) {
      const cle = `${roleDepositaire.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDepositaire.id } });
      accordees.add(cle);
    }
  }

// 2treize) Permissions « Remise au détenteur » : accordées aux rôles
  // Demandeur et Dépositaire (le contrôleur accepte les deux). Le contrôleur
  // vérifie en outre l'appropriation par direction.
  // Les permissions sur les lignes sont nécessaires pour que le sanitizer
  // n'enlève pas le peuplement de `lignes` dans les réponses.
  if (roleDemandeur) {
    for (const action of REMISE_DETENTEUR_ACTIONS) {
      const cle = `${roleDemandeur.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDemandeur.id } });
      accordees.add(cle);
    }
    for (const action of REMISE_DETENTEUR_LIGNE_ACTIONS) {
      const cle = `${roleDemandeur.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDemandeur.id } });
      accordees.add(cle);
    }
  }
  if (roleDepositaire) {
    for (const action of REMISE_DETENTEUR_ACTIONS) {
      const cle = `${roleDepositaire.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDepositaire.id } });
      accordees.add(cle);
    }
    for (const action of REMISE_DETENTEUR_LIGNE_ACTIONS) {
      const cle = `${roleDepositaire.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roleDepositaire.id } });
      accordees.add(cle);
    }
  }

  // Admin applicatif : mêmes permissions
  if (roles.admin) {
    for (const action of REMISE_DETENTEUR_ACTIONS) {
      const cle = `admin:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roles.admin.id } });
      accordees.add(cle);
    }
    for (const action of REMISE_DETENTEUR_LIGNE_ACTIONS) {
      const cle = `admin:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roles.admin.id } });
      accordees.add(cle);
    }
  }

  // 2treize bis) LECTURE DES RÉCEPTIONS PHYSIQUES pour l'admin APPLICATIF.
  //
  // Même défaut que les sorties (voir « 2septies ter ») : le rôle `admin`
  // (« Administration Centrale ») a accès à TOUTES les rubriques côté
  // frontend (SimpleSidebar : `allowedPages = navItems.map(...)`, et
  // DashboardLayout ne le redirige jamais), mais `GET /api/receptions-physiques`
  // lui renvoyait 403 et l'écran « Réception physique » affichait une erreur au
  // chargement. Seules des permissions de LECTURE sont accordées — `create`
  // reste réservé au Demandeur/Dépositaire.
  if (roles.admin) {
    for (const action of RECEPTION_PHYSIQUE_READ_ACTIONS) {
      const cle = `admin:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: roles.admin.id } });
      accordees.add(cle);
    }
  }

  // 2quatorze) Notification Outbox : lecture des notifications propres à chaque
  // utilisateur. Accordée à tous les rôles métier + l'admin applicatif.
  for (const type of ROLES_NOTIFICATION_OUTBOX) {
    const role = roles[type];
    if (!role) continue;
    for (const action of NOTIFICATION_OUTBOX_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  if (roles.admin) {
    for (const action of NOTIFICATION_OUTBOX_ACTIONS) {
      const cle = `admin:${action}`;
      if (!accordees.has(cle)) {
        await permQuery.create({ data: { action, role: roles.admin.id } });
        accordees.add(cle);
      }
    }
  }

  // 2quatorze bis) Assistant IA : ouvert à tous les profils connectés
  // (rôles métier + admin applicatif). Le contrôleur filtre les conversations
  // par utilisateur, aucune donnée d'autrui n'est accessible.
  for (const type of ROLES_NOTIFICATION_OUTBOX) {
    const role = roles[type];
    if (!role) continue;
    for (const action of ASSISTANT_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }
  if (roles.admin) {
    for (const action of ASSISTANT_ACTIONS) {
      const cle = `admin:${action}`;
      if (!accordees.has(cle)) {
        await permQuery.create({ data: { action, role: roles.admin.id } });
        accordees.add(cle);
      }
    }
  }

  // 2douzaines bis) Réception physique : accordée au Dépositaire (et à l'admin
  // applicatif) pour create/find/findOne sur les réceptions et create sur les
  // lignes de réception.
  for (const type of ROLES_RECEPTION) {
    const role = roles[type];
    if (!role) continue;
    for (const action of RECEPTION_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2douzaines ter) Anomalies : create/find/findOne au Dépositaire ; resolve
  // au Dépositaire (et à l'admin applicatif) — résolution avec verrou version.
  for (const type of ROLES_ANOMALIE) {
    const role = roles[type];
    if (!role) continue;
    for (const action of ANOMALIE_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 2douzaines quater) Journal-action (immuable) : find seul au Dépositaire,
  // lecture seule, pas d'écriture directe sur ce modèle.
  for (const type of ROLES_JOURNAL_ACTION) {
    const role = roles[type];
    if (!role) continue;
    for (const action of JOURNAL_ACTION_ACTIONS) {
      const cle = `${role.type}:${action}`;
      if (accordees.has(cle)) continue;
      await permQuery.create({ data: { action, role: role.id } });
      accordees.add(cle);
    }
  }

  // 3) Comptes de démonstration (connexion JWT /api/auth/local) :
  //    Demandeur + les 3 signataires de la validation à 3 signatures +
  //    l'admin, le comptable et le demandeur de direction que l'interface
  //    propose aussi (sans eux : aucun jeton, lectures en anonyme).
  const demoUsers = [
    { ...DEMO_DEMANDEUR, roleType: 'demandeur' },
    ...DEMO_SIGNATAIRES,
    ...DEMO_COMPLEMENTS,
  ];
  for (const demo of demoUsers) {
    const existingUser = await userQuery.findOne({
      where: { email: demo.email },
    });
    const { roleType, ...data } = demo;
    if (existingUser) {
      // S'assurer que le compte démo existe avec le statut attendu
      // (confirmé, non bloqué) sans toucher au mot de passe ni aux autres données.
      const updates = {};
      if (existingUser.confirmed !== true) updates.confirmed = true;
      if (existingUser.blocked !== false) updates.blocked = false;
      if (Object.keys(updates).length > 0) {
        await userQuery.update({ where: { id: existingUser.id }, data: updates });
        strapi.log.info(
          `[auth] Compte ${roleType} mis à jour : ${demo.email}`
        );
      }
      continue;
    }
    await strapi
      .plugin('users-permissions')
      .service('user')
      .add({ ...data, provider: 'local', confirmed: true, blocked: false, role: roles[roleType].id });
    // Le mot de passe n'est PAS journalisé (il est en clair dans le code
    // source des comptes de démonstration) : seul le compte est tracé.
    strapi.log.info(`[auth] Compte ${roleType} créé : ${demo.email}`);
  }
}

async function seedOrganisation(strapi) {
  const existing = await strapi
    .documents('api::direction.direction')
    .findMany({ limit: 1 });

  if (existing.length > 0) {
    strapi.log.info('[seed] Directions déjà présentes : seed ignoré.');
    return;
  }

  strapi.log.info('[seed] Base vide -> insertion des directions/services/employés...');
  let nbServices = 0;
  let nbEmployees = 0;

  for (const dir of SEED_DIRECTIONS) {
    const direction = await strapi.documents('api::direction.direction').create({
      data: {
        nom_direction: dir.nom_direction,
        abreviation: dir.abreviation,
        description: dir.description,
        directeur: dir.directeur,
        directeur_email: dir.directeur_email,
        localisation: dir.localisation,
      },
      status: 'published',
    });

    for (const svc of dir.services) {
      const service = await strapi.documents('api::service.service').create({
        data: {
          nom_service: svc.nom_service,
          description: svc.description,
          responsable: svc.responsable,
          responsable_email: svc.responsable_email,
          localisation: svc.localisation,
          direction: direction.documentId,
        },
        status: 'published',
      });
      nbServices += 1;

      for (const emp of svc.employees) {
        await strapi.documents('api::employee.employee').create({
          data: {
            ...emp,
            corps: 'Fonctionnaire',
            statut: 'actif',
            service: service.documentId,
          },
          status: 'published',
        });
        nbEmployees += 1;
      }
    }
  }

  strapi.log.info(
    `[seed] Terminé : ${SEED_DIRECTIONS.length} directions, ${nbServices} services, ${nbEmployees} employés.`
  );
}

const { seedReddition } = require('./utils/seedReddition');

// Simple materials for distribution functionality
const SEED_MATERIELS = [
  { designation: 'Tapis de souris', nomenclature: '03', valeur_unitaire: 5000, quantite_stock: 10, statut: 'en_stock' },
  { designation: 'Clavier compact', nomenclature: '03', valeur_unitaire: 25000, quantite_stock: 5, statut: 'en_stock' },
  { designation: 'Casque audio', nomenclature: '03', valeur_unitaire: 15000, quantite_stock: 8, statut: 'en_stock' },
  { designation: 'Webcam HD', nomenclature: '03', valeur_unitaire: 30000, quantite_stock: 12, statut: 'en_stock' },
];

async function seedMaterials(strapi) {
  const existing = await strapi
    .documents('api::material.material')
    .count();

  if (existing > 0) {
    strapi.log.info('[seed-materiels] Matériels déjà présents : seed ignoré.');
    return;
  }

  strapi.log.info('[seed-materiels] Insertion des matériels de base...');
  let count = 0;

  for (const materielData of SEED_MATERIELS) {
    await strapi.documents('api::material.material').create({
      data: materielData,
      status: 'published',
    });
    count++;
  }

  strapi.log.info(`[seed-materiels] Terminé : ${count} matériels insérés.`);
}

/**
 * Paramètres système : crée la LIGNE UNIQUE si la table est vide.
 *
 * La lecture (GET /api/parametre-systeme) doit toujours renvoyer des valeurs
 * exploitables : sans cette ligne, le frontend retomberait sur ses valeurs
 * par défaut sans rien persister. Les valeurs par défaut reprennent celles de
 * l'écran Paramètres (schéma : api::parametre-systeme.parametre-systeme).
 */
/**
 * Complète l'historique des mouvements.
 *
 * L'écran « Mouvements » de l'administration lit la table `mouvements`. Les
 * entrées créées avant la mise en place du traçage n'y ont aucune trace :
 * elles n'apparaissent donc jamais, alors qu'elles existent bien dans
 * `entrees`. Au démarrage, on crée UNE trace « Entrée enregistrée » pour
 * chaque entrée qui n'en a aucune. Opération idempotente : une entrée déjà
 * tracée n'est jamais dupliquée, et les traces existantes ne sont pas
 * modifiées.
 */
async function ensureMouvementsEntrees(strapi) {
  const entrees = await strapi.documents('api::entree.entree').findMany({
    populate: ['lignes', 'demandeur'],
    limit: -1,
  });
  if (!entrees || entrees.length === 0) return;

  const traces = await strapi.documents('api::mouvement.mouvement').findMany({
    filters: { type: 'entree' },
    fields: ['reference'],
    limit: -1,
  });
  const referencees = new Set(
    (traces || []).map((trace) => trace.reference).filter(Boolean)
  );

  let creees = 0;
  for (const entree of entrees) {
    if (!entree.reference || referencees.has(entree.reference)) continue;

    const lignes = entree.lignes || [];
    const date = (entree.date_entree || entree.createdAt || '')
      .toString()
      .slice(0, 10);

    await strapi.documents('api::mouvement.mouvement').create({
      data: {
        reference: entree.reference,
        type: 'entree',
        date_mouvement: date || new Date().toISOString().slice(0, 10),
        utilisateur:
          entree.demandeur?.username || entree.responsable || 'Système',
        action: 'Entrée enregistrée',
        materiel:
          lignes
            .map((ligne) => ligne.designation)
            .filter(Boolean)
            .join(', ') || '—',
        quantite: lignes.reduce(
          (sum, ligne) => sum + (Number(ligne.quantite) || 0),
          0
        ),
        statut: entree.statut || 'en_attente',
        entree: entree.documentId,
        observations:
          "Reprise de l'historique : entrée déjà présente en base, sans trace de mouvement.",
      },
    });
    referencees.add(entree.reference);
    creees += 1;
  }

  if (creees > 0) {
    strapi.log.info(
      `[mouvements] ${creees} entrée(s) reprise(s) dans l'historique des mouvements.`
    );
  }
}

async function ensureParametresSysteme(strapi) {
  const query = strapi.db.query('api::parametre-systeme.parametre-systeme');
  const existant = await query.findOne();
  if (existant) return;
  await query.create({
    data: {
      password_expiry: 90,
      session_timeout: 30,
      two_factor_enabled: false,
      backup_frequency: 'daily',
      log_level: 'info',
      max_file_size: 10,
      maintenance_mode: false,
      email_notifications: true,
      push_notifications: true,
      sms_notifications: false,
      alert_threshold: 5,
      theme: 'auto',
      language: 'fr',
      date_format: 'dd/mm/yyyy',
      timezone: 'Europe/Paris',
      company_name: 'ComptaMatiere',
      company_email: 'admin@company.com',
      support_email: 'support@company.com',
      max_users: 100,
    },
  });
  strapi.log.info('[parametres] Paramètres système initialisés.');
}

// ---------------------------------------------------------------------------
// Explications d'action affichées dans les pop-ups d'aide (guide IA).
//
// Chaque entrée est identifiée par un `code` stable utilisé par le frontend.
// `roles` limite l'explication aux rôles concernés ; `*` la rend visible pour
// tous. Le seed est idempotent et met à jour le contenu à chaque démarrage.
// ---------------------------------------------------------------------------
const AIDE_ACTIONS_SEED = [
  {
    code: 'stock.consulter',
    titre: 'Consulter la fiche de stock',
    module: 'Équipements',
    roles: ['*'],
    ordre: 10,
    description:
      'La fiche de stock présente la désignation, la catégorie, la quantité disponible et les photos de référence du matériel.',
    etapes: [
      'Ouvrez le menu « Équipements » ou « Matériels ».',
      'Recherchez le matériel par désignation, catégorie ou nomenclature.',
      'Cliquez sur la fiche pour consulter le stock et les mouvements associés.',
    ],
  },
  {
    code: 'demande.creer',
    titre: 'Créer une demande de matériel',
    module: 'Demandes',
    roles: ['demandeur'],
    ordre: 20,
    description:
      'Une demande exprime un besoin en matériel. Elle est ensuite examinée par le dépositaire, qui l’approuve ou la rejette.',
    etapes: [
      'Ouvrez « Mes demandes » puis cliquez sur « Nouvelle demande ».',
      'Choisissez la direction, le service et le matériel souhaité.',
      'Renseignez les quantités et le justificatif, puis envoyez la demande.',
      'Suivez son statut dans la liste : en attente, approuvée, rejetée ou sortie effectuée.',
    ],
  },
  {
    code: 'demande.approuver',
    titre: 'Approuver une demande',
    module: 'Demandes',
    roles: ['depositaire'],
    ordre: 30,
    description:
      'L’approbation confirme les quantités accordées au demandeur et prépare la création de l’ordre de sortie.',
    etapes: [
      'Ouvrez « Demandes à traiter ».',
      'Vérifiez la disponibilité du stock et ajustez les quantités si nécessaire.',
      'Cliquez sur « Approuver » : la demande passe en attente d’ordre de sortie.',
    ],
  },
  {
    code: 'demande.rejeter',
    titre: 'Rejeter une demande',
    module: 'Demandes',
    roles: ['depositaire'],
    ordre: 40,
    description:
      'Le rejet clôt la demande. Un motif est obligatoire afin que le demandeur comprenne la décision.',
    etapes: [
      'Ouvrez « Demandes à traiter » et sélectionnez la demande.',
      'Cliquez sur « Rejeter ».',
      'Saisissez le motif du rejet puis confirmez.',
    ],
  },
  {
    code: 'ordre.creer',
    titre: 'Créer un ordre de sortie',
    module: 'Sorties',
    roles: ['depositaire'],
    ordre: 50,
    description:
      'L’ordre de sortie matérialise la sortie du matériel depuis une demande approuvée. Il suit ensuite un circuit de trois signatures.',
    etapes: [
      'Depuis une demande approuvée, cliquez sur « Créer l’ordre de sortie ».',
      'Vérifiez le demandeur, la direction et les lignes de matériel.',
      'Validez : l’ordre entre dans le circuit de signature.',
    ],
  },
  {
    code: 'sortie.signer.magasinier',
    titre: 'Préparer et signer une sortie (1/3)',
    module: 'Sorties',
    roles: ['magasinier'],
    ordre: 60,
    description:
      'Le magasinier contrôle le matériel, prépare l’ordre et pose la première signature.',
    etapes: [
      'Ouvrez l’espace magasinier puis l’ordre à préparer.',
      'Contrôlez l’état des lignes (neuf, bon, moyen, défaillant) et ajoutez les observations.',
      'Signez : l’ordre passe au dépositaire pour la signature 2/3.',
    ],
  },
  {
    code: 'sortie.signer.depositaire',
    titre: 'Signer un ordre de sortie (2/3)',
    module: 'Sorties',
    roles: ['depositaire'],
    ordre: 70,
    description:
      'La signature du dépositaire confirme la préparation et transmet l’ordre au chef logistique.',
    etapes: [
      'Ouvrez les ordres en attente de votre signature.',
      'Relisez les contrôles du magasinier et les quantités.',
      'Signez : l’ordre part à l’autorisation logistique.',
    ],
  },
  {
    code: 'sortie.autoriser',
    titre: 'Autoriser une sortie (3/3)',
    module: 'Sorties',
    roles: ['logistique'],
    ordre: 80,
    description:
      'L’autorisation logistique est la dernière signature. Elle déclenche le débit du stock et l’inscription au journal comptable.',
    etapes: [
      'Ouvrez « Ordres à autoriser ».',
      'Vérifiez l’ordre et ses signatures précédentes.',
      'Cliquez sur « Autoriser » : le stock est débité et la remise peut être enregistrée.',
    ],
  },
  {
    code: 'sortie.remise',
    titre: 'Remettre le matériel au détenteur',
    module: 'Distribution',
    roles: ['magasinier', 'depositaire'],
    ordre: 90,
    description:
      'La remise enregistre qui a réellement reçu le matériel et à quelle date. Elle ne modifie pas le stock, déjà débité.',
    etapes: [
      'Ouvrez la distribution et sélectionnez l’ordre autorisé.',
      'Saisissez le détenteur (ou son mandataire) et la date de remise.',
      'Confirmez : le bon de remise peut être imprimé.',
    ],
  },
  {
    code: 'entree.controler',
    titre: 'Contrôler et signer une entrée',
    module: 'Entrées',
    roles: ['magasinier'],
    ordre: 100,
    description:
      'Le magasinier vérifie le matériel reçu, saisit son état et rattache les photos de contrôle.',
    etapes: [
      'Ouvrez « Arrivée matériel » et sélectionnez la pièce à contrôler.',
      'Vérifiez les quantités, l’état et les pièces justificatives.',
      'Ajoutez des photos si nécessaire puis signez la réception.',
    ],
  },
  {
    code: 'entree.valider',
    titre: 'Valider une entrée (3 signatures)',
    module: 'Entrées',
    roles: ['depositaire'],
    ordre: 110,
    description:
      'Une entrée est validée après les signatures du dépositaire et des deux chefs de service.',
    etapes: [
      'Ouvrez la fiche d’entrée en attente.',
      'Contrôlez les lignes et les observations du magasinier.',
      'Signez votre étape : les signatures suivantes restent visibles dans le circuit.',
    ],
  },
  {
    code: 'transfert.creer',
    titre: 'Créer un transfert',
    module: 'Transferts',
    roles: ['demandeur', 'depositaire', 'magasinier', 'logistique', 'comptable'],
    ordre: 120,
    description:
      'Un transfert déplace du matériel entre directions. Il suit un circuit de signatures avant validation.',
    etapes: [
      'Ouvrez « Transferts » puis « Nouveau transfert ».',
      'Choisissez la direction de destination et les matériels.',
      'Validez la création : le transfert attend les signatures prévues.',
    ],
  },
  {
    code: 'transfert.valider',
    titre: 'Valider un transfert',
    module: 'Transferts',
    roles: ['logistique'],
    ordre: 130,
    description:
      'La validation logistique clôt le transfert et le rend visible dans la direction de destination.',
    etapes: [
      'Ouvrez le transfert en attente de validation.',
      'Vérifiez les signatures déjà posées.',
      'Signez pour valider le transfert.',
    ],
  },
  {
    code: 'reception.physique',
    titre: 'Confirmer une réception physique',
    module: 'Réception physique',
    roles: ['demandeur', 'depositaire'],
    ordre: 140,
    description:
      'La réception physique confirme que la direction a bien reçu le matériel d’une sortie.',
    etapes: [
      'Ouvrez « Réception physique » et sélectionnez la sortie concernée.',
      'Vérifiez les lignes reçues et signalez les écarts éventuels.',
      'Confirmez la réception : le demandeur et le dépositaire sont notifiés.',
    ],
  },
  {
    code: 'journal.exporter',
    titre: 'Exporter le journal comptable',
    module: 'Journal',
    roles: ['depositaire', 'magasinier', 'logistique', 'comptable', 'admin'],
    ordre: 150,
    description:
      'L’export produit le journal officiel au format PDF ou Excel, à partir des mouvements enregistrés en base.',
    etapes: [
      'Ouvrez « Journal ».',
      'Filtrez la période ou le type de mouvement si besoin.',
      'Cliquez sur « Exporter PDF » ou « Exporter Excel ».',
    ],
  },
  {
    code: 'rapport.consulter',
    titre: 'Consulter les rapports et la reddition',
    module: 'Rapports',
    roles: ['depositaire', 'logistique', 'comptable', 'admin'],
    ordre: 160,
    description:
      'Les rapports présentent l’inventaire, l’état appréciatif, le grand-livre et le bordereau de la période.',
    etapes: [
      'Ouvrez « Rapports » ou « Reddition de compte ».',
      'Choisissez la période et le type de rapport.',
      'Consultez le rapport ou exportez-le.',
    ],
  },
  {
    code: 'utilisateur.creer',
    titre: 'Créer un compte utilisateur',
    module: 'Administration',
    roles: ['admin'],
    ordre: 170,
    description:
      'La création d’un compte attribue un rôle, une direction et un statut à un nouvel utilisateur.',
    etapes: [
      'Ouvrez « Utilisateurs » puis cliquez sur « Ajouter un utilisateur ».',
      'Renseignez le nom, l’email, le rôle et la direction.',
      'Définissez le mot de passe initial et le statut, puis validez.',
    ],
  },
  {
    code: 'parametres.modifier',
    titre: 'Modifier les paramètres système',
    module: 'Paramètres',
    roles: ['admin'],
    ordre: 180,
    description:
      'Les paramètres système contrôlent le thème, la sécurité, les notifications et les seuils d’alerte.',
    etapes: [
      'Ouvrez « Paramètres ».',
      'Modifiez les valeurs souhaitées (thème, seuil d’alerte, notifications…).',
      'Enregistrez : les valeurs sont persistées en base.',
    ],
  },
];

async function ensureAidesActions(strapi) {
  const query = strapi.db.query('api::assistant.action-aide');
  let crees = 0;
  let maj = 0;
  for (const aide of AIDE_ACTIONS_SEED) {
    const existant = await query.findOne({ where: { code: aide.code } });
    if (existant) {
      await query.update({ where: { id: existant.id }, data: aide });
      maj += 1;
    } else {
      await query.create({ data: aide });
      crees += 1;
    }
  }
  if (crees > 0 || maj > 0) {
    strapi.log.info(
      `[assistant] Explications d'action : ${crees} créée(s), ${maj} mise(s) à jour.`
    );
  }
}

// ---------------------------------------------------------------------------
// Suggestions affichées dans le pop-up IA, filtrées par rôle.
// `libelle` est le texte court du bouton ; `prompt` est la question envoyée
// au modèle. Le seed est idempotent (clé : libelle + rôle principal).
// ---------------------------------------------------------------------------
const SUGGESTIONS_GUIDE_SEED = [
  {
    libelle: 'Le circuit d’une sortie',
    prompt:
      'Explique-moi le circuit complet d’une sortie de matériel, étape par étape, et qui signe à chaque étape.',
    roles: ['*'],
    ordre: 10,
  },
  {
    libelle: 'Où voir la fiche de stock ?',
    prompt:
      'Où puis-je consulter la fiche de stock d’un matériel et que contient-elle ?',
    roles: ['*'],
    ordre: 20,
  },
  {
    libelle: 'Créer une demande',
    prompt:
      'Comment créer une demande de matériel, étape par étape ? Quels champs dois-je renseigner ?',
    roles: ['demandeur'],
    ordre: 30,
  },
  {
    libelle: 'Suivre mes demandes',
    prompt:
      'Où puis-je suivre l’état de mes demandes, de mes sorties et de mes mouvements ?',
    roles: ['demandeur'],
    ordre: 40,
  },
  {
    libelle: 'Créer un transfert',
    prompt:
      'Comment créer un transfert de matériel vers une autre direction, et quelles signatures sont nécessaires ?',
    roles: ['demandeur'],
    ordre: 50,
  },
  {
    libelle: 'Réception physique',
    prompt:
      'Comment confirmer la réception physique du matériel dans ma direction ?',
    roles: ['demandeur'],
    ordre: 60,
  },
  {
    libelle: 'Approuver une demande',
    prompt:
      'Comment approuver ou rejeter une demande, et comment ajuster les quantités accordées ?',
    roles: ['depositaire'],
    ordre: 70,
  },
  {
    libelle: 'Créer un ordre de sortie',
    prompt:
      'Comment créer un ordre de sortie à partir d’une demande approuvée ?',
    roles: ['depositaire'],
    ordre: 80,
  },
  {
    libelle: 'Validation d’une entrée',
    prompt:
      'Quelles sont les étapes et les signatures de la validation d’une entrée de matériel ?',
    roles: ['depositaire'],
    ordre: 90,
  },
  {
    libelle: 'Journal et rapports',
    prompt:
      'Comment consulter le journal, les rapports et la reddition de compte de ma direction ?',
    roles: ['depositaire'],
    ordre: 100,
  },
  {
    libelle: 'Préparer une sortie',
    prompt:
      'Comment préparer et signer une sortie à l’étape 1/3 (magasinier) ?',
    roles: ['magasinier'],
    ordre: 110,
  },
  {
    libelle: 'Contrôler une entrée',
    prompt:
      'Comment contrôler le matériel reçu et signer une entrée ?',
    roles: ['magasinier'],
    ordre: 120,
  },
  {
    libelle: 'Remise au détenteur',
    prompt:
      'Comment enregistrer la remise du matériel au détenteur après autorisation ?',
    roles: ['magasinier', 'depositaire'],
    ordre: 130,
  },
  {
    libelle: 'Autoriser une sortie',
    prompt:
      'Comment autoriser une sortie à l’étape 3/3 et déclencher le débit du stock ?',
    roles: ['logistique'],
    ordre: 140,
  },
  {
    libelle: 'Valider un transfert',
    prompt:
      'Comment valider un transfert en tant que chef logistique ?',
    roles: ['logistique'],
    ordre: 150,
  },
  {
    libelle: 'Exporter le journal',
    prompt:
      'Comment exporter le journal comptable en PDF ou en Excel ?',
    roles: ['comptable'],
    ordre: 160,
  },
  {
    libelle: 'Reddition de compte',
    prompt:
      'Que contient la reddition de compte et comment la consulter ?',
    roles: ['comptable'],
    ordre: 170,
  },
  {
    libelle: 'Grand-livre et inventaire',
    prompt:
      'Où consulter le grand-livre, l’inventaire et l’état appréciatif ?',
    roles: ['comptable'],
    ordre: 180,
  },
  {
    libelle: 'Créer un utilisateur',
    prompt:
      'Comment créer un compte utilisateur et lui attribuer un rôle et une direction ?',
    roles: ['admin'],
    ordre: 190,
  },
  {
    libelle: 'Rôles et permissions',
    prompt:
      'Que peut faire chaque rôle dans ComptaMatière ? Explique-moi les permissions.',
    roles: ['admin'],
    ordre: 200,
  },
  {
    libelle: 'Journal global',
    prompt:
      'Où consulter les actions et le journal de tous les utilisateurs ?',
    roles: ['admin'],
    ordre: 210,
  },
];

async function ensureSuggestionsGuide(strapi) {
  const query = strapi.db.query('api::assistant.assistant-suggestion');
  let crees = 0;
  let maj = 0;
  for (const suggestion of SUGGESTIONS_GUIDE_SEED) {
    const existant = await query.findOne({
      where: { libelle: suggestion.libelle },
    });
    if (existant) {
      await query.update({ where: { id: existant.id }, data: suggestion });
      maj += 1;
    } else {
      await query.create({ data: suggestion });
      crees += 1;
    }
  }
  if (crees > 0 || maj > 0) {
    strapi.log.info(
      `[assistant] Suggestions du guide : ${crees} créée(s), ${maj} mise(s) à jour.`
    );
  }
}

module.exports = {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register(/*{ strapi }*/) {},

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }) {
    // [Supprimé] Une tentative de réinjecter la relation « role » dans la
    // réponse de POST /api/auth/local en enveloppant
    // `userService.sanitizeUser` : SANS EFFET. Le contrôleur `auth` du plugin
    // users-permissions utilise un `sanitizeUser` LOCAL (closure) qui appelle
    // directement `strapi.contentAPI.sanitize.output` — la méthode du service
    // n'est jamais appelée sur ce chemin (vérifié : la réponse de connexion
    // ne contenait toujours pas `role`, ni sur GET /api/users/me).
    // Le rôle réel est désormais servi par GET /api/session/role, calculé en
    // base : voir api/session-role/controllers/session-role.js et
    // SESSION_ROLE_ACTION (déclaré plus haut dans ce fichier).
    try {
      await ensureAuthSetup(strapi);
    } catch (err) {
      strapi.log.error(`[auth] Échec de la configuration d'authentification : ${err.message}`);
    }
    try {
      await ensureParametresSysteme(strapi);
    } catch (err) {
      strapi.log.error(`[parametres] Échec de l'initialisation : ${err.message}`);
    }
    try {
      await seedOrganisation(strapi);
    } catch (err) {
      strapi.log.error(`[seed] Échec du seed : ${err.message}`);
    }
    try {
      await seedReddition(strapi);
    } catch (err) {
      strapi.log.error(`[seed-reddition] Échec : ${err.message}`);
    }
    try {
      await seedMaterials(strapi);
    } catch (err) {
      strapi.log.error(`[seed-materiels] Échec : ${err.message}`);
    }
    try {
      await ensureAidesActions(strapi);
    } catch (err) {
      strapi.log.error(`[assistant] Échec du seed des explications d'action : ${err.message}`);
    }
    try {
      await ensureSuggestionsGuide(strapi);
    } catch (err) {
      strapi.log.error(`[assistant] Échec du seed des suggestions du guide : ${err.message}`);
    }
    try {
      await ensureMouvementsEntrees(strapi);
    } catch (err) {
      strapi.log.error(`[mouvements] Échec de la reprise : ${err.message}`);
    }

    // Colonne `mdp_change` + index d'unicité de `aide_vue` : tables créées par
    // la synchronisation de schéma Strapi, complétées ici de façon idempotente.
    try {
      const migrationPremiereUtilisation = require('../database/migrations/20261126100000_premiere-utilisation');
      await migrationPremiereUtilisation.up(strapi.db.connection);
      const migrationAutoUneFois = require('../database/migrations/20261127100000_visite-auto-une-seule-fois');
      await migrationAutoUneFois.up(strapi.db.connection);
    } catch (err) {
      strapi.log.error(`[aide] Échec de la migration : ${err.message}`);
    }

    // Garantit que les colonnes utilisées par le SQL BRUT du distributeur
    // existent sur la table notification_outboxes.
    //
    // ATTENTION — ce sont les noms de COLONNES de la table (snake_case) :
    // `last_attempt_at` et `last_error`. Les former camelCase
    // ('lastAttemptAt', 'lastError') fait échouer les UPDATE du
    // distributeur avec « no such column » et bloque TOUTE distribution de
    // notification. La colonne `cle_unicite` (clé d'idempotence de
    // l'événement `nouvelle_demande`) est également garantie ici.
    for (const [colonne, type] of [
      ['last_attempt_at', 'DATETIME'],
      ['last_error', 'TEXT'],
      ['cle_unicite', 'VARCHAR(255)'],
    ]) {
      try {
        await strapi.db.connection.raw(
          `ALTER TABLE notification_outboxes ADD COLUMN ${colonne} ${type}`
        );
        strapi.log.info(`[notification-outbox] Colonne ${colonne} ajoutée.`);
      } catch (e) {
        if (!/duplicate column/i.test(e.message || '')) {
          strapi.log.warn(
            `[notification-outbox] Impossible d'ajouter ${colonne} : ${e.message}`
          );
        }
      }
    }

    // Enregistrement des routes de notification (SSE + outbox) sur le routeur
    // de contenu (préfixe /api). Les fichiers api/*/routes/* ne sont pas chargés
    // automatiquement par Strapi pour ces APIs ; on déclare donc explicitement
    // les routes sur le content-api router via strapi.server.routes().
    try {
      strapi.server.routes({
        type: 'content-api',
        routes: [
          {
            method: 'GET',
            path: '/sse/stream',
            handler: 'api::notification.notification.stream',
            config: { auth: false },
          },
          {
            method: 'GET',
            path: '/notification-outbox/notifications',
            handler: 'api::notification-outbox.notification-outbox.find',
            config: { auth: false },
          },
        ],
      });
      strapi.log.info('[routes] Routes notification enregistrées sur le content-api router');
    } catch (err) {
      strapi.log.error(`[routes] Échec de l'enregistrement des routes notification : ${err.message}`);
    }

  },
};
