import type { Schema, Struct } from '@strapi/strapi';

export interface AdminApiToken extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_api_tokens';
  info: {
    description: '';
    displayName: 'Api Token';
    name: 'Api Token';
    pluralName: 'api-tokens';
    singularName: 'api-token';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    accessKey: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    adminPermissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::permission'
    >;
    adminUserOwner: Schema.Attribute.Relation<'manyToOne', 'admin::user'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }> &
      Schema.Attribute.DefaultTo<''>;
    encryptedKey: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    expiresAt: Schema.Attribute.DateTime;
    kind: Schema.Attribute.Enumeration<['content-api', 'admin']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'content-api'>;
    lastUsedAt: Schema.Attribute.DateTime;
    lifespan: Schema.Attribute.BigInteger;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::api-token'> &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::api-token-permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    type: Schema.Attribute.Enumeration<['read-only', 'full-access', 'custom']> &
      Schema.Attribute.DefaultTo<'read-only'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminApiTokenPermission extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_api_token_permissions';
  info: {
    description: '';
    displayName: 'API Token Permission';
    name: 'API Token Permission';
    pluralName: 'api-token-permissions';
    singularName: 'api-token-permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::api-token-permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.Relation<'manyToOne', 'admin::api-token'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminPermission extends Struct.CollectionTypeSchema {
  collectionName: 'admin_permissions';
  info: {
    description: '';
    displayName: 'Permission';
    name: 'Permission';
    pluralName: 'permissions';
    singularName: 'permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    actionParameters: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<{}>;
    apiToken: Schema.Attribute.Relation<'manyToOne', 'admin::api-token'>;
    conditions: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<[]>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::permission'> &
      Schema.Attribute.Private;
    properties: Schema.Attribute.JSON & Schema.Attribute.DefaultTo<{}>;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.Relation<'manyToOne', 'admin::role'>;
    subject: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminRole extends Struct.CollectionTypeSchema {
  collectionName: 'admin_roles';
  info: {
    description: '';
    displayName: 'Role';
    name: 'Role';
    pluralName: 'roles';
    singularName: 'role';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    code: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::role'> &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<'oneToMany', 'admin::permission'>;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users: Schema.Attribute.Relation<'manyToMany', 'admin::user'>;
  };
}

export interface AdminSession extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_sessions';
  info: {
    description: 'Session Manager storage';
    displayName: 'Session';
    name: 'Session';
    pluralName: 'sessions';
    singularName: 'session';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
    i18n: {
      localized: false;
    };
  };
  attributes: {
    absoluteExpiresAt: Schema.Attribute.DateTime & Schema.Attribute.Private;
    childId: Schema.Attribute.String & Schema.Attribute.Private;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    deviceId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    expiresAt: Schema.Attribute.DateTime &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::session'> &
      Schema.Attribute.Private;
    metadata: Schema.Attribute.JSON & Schema.Attribute.Private;
    origin: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    sessionId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.Unique;
    status: Schema.Attribute.String & Schema.Attribute.Private;
    type: Schema.Attribute.String & Schema.Attribute.Private;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    userId: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
  };
}

export interface AdminTransferToken extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_transfer_tokens';
  info: {
    description: '';
    displayName: 'Transfer Token';
    name: 'Transfer Token';
    pluralName: 'transfer-tokens';
    singularName: 'transfer-token';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    accessKey: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }> &
      Schema.Attribute.DefaultTo<''>;
    expiresAt: Schema.Attribute.DateTime;
    lastUsedAt: Schema.Attribute.DateTime;
    lifespan: Schema.Attribute.BigInteger;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token-permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminTransferTokenPermission
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_transfer_token_permissions';
  info: {
    description: '';
    displayName: 'Transfer Token Permission';
    name: 'Transfer Token Permission';
    pluralName: 'transfer-token-permissions';
    singularName: 'transfer-token-permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'admin::transfer-token-permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    token: Schema.Attribute.Relation<'manyToOne', 'admin::transfer-token'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface AdminUser extends Struct.CollectionTypeSchema {
  collectionName: 'admin_users';
  info: {
    description: '';
    displayName: 'User';
    name: 'User';
    pluralName: 'users';
    singularName: 'user';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    apiTokens: Schema.Attribute.Relation<'oneToMany', 'admin::api-token'> &
      Schema.Attribute.Private;
    blocked: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    email: Schema.Attribute.Email &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    firstname: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    isActive: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    lastname: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'admin::user'> &
      Schema.Attribute.Private;
    password: Schema.Attribute.Password &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    preferedLanguage: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    registrationToken: Schema.Attribute.String & Schema.Attribute.Private;
    resetPasswordToken: Schema.Attribute.String & Schema.Attribute.Private;
    resetPasswordTokenExpiresAt: Schema.Attribute.DateTime &
      Schema.Attribute.Private;
    roles: Schema.Attribute.Relation<'manyToMany', 'admin::role'> &
      Schema.Attribute.Private;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    username: Schema.Attribute.String;
  };
}

export interface ApiAideAide extends Struct.CollectionTypeSchema {
  collectionName: 'aide_vue';
  info: {
    description: 'Boutons de la visite guid\u00E9e d\u00E9j\u00E0 expliqu\u00E9s \u00E0 un utilisateur.';
    displayName: 'Aide vue';
    pluralName: 'aides';
    singularName: 'aide';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    bouton: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 50;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<'oneToMany', 'api::aide.aide'> &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user_id: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.Private;
    vu_le: Schema.Attribute.DateTime;
  };
}

export interface ApiAnomalieAnomalie extends Struct.CollectionTypeSchema {
  collectionName: 'anomalies';
  info: {
    displayName: 'Anomalie';
    pluralName: 'anomalies';
    singularName: 'anomalie';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_ouverture: Schema.Attribute.Date & Schema.Attribute.Required;
    date_resolution: Schema.Attribute.Date;
    description: Schema.Attribute.Text & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::anomalie.anomalie'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    reception: Schema.Attribute.Relation<
      'manyToOne',
      'api::reception.reception'
    > &
      Schema.Attribute.Required;
    reception_ligne: Schema.Attribute.Relation<
      'manyToOne',
      'api::reception-ligne.reception-ligne'
    >;
    responsable: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
    statut: Schema.Attribute.Enumeration<
      ['ouverte', 'en_cours', 'resolue', 'rejetee']
    > &
      Schema.Attribute.Required;
    type_anomalie: Schema.Attribute.Enumeration<
      ['manquant', 'endommage', 'non_conforme', 'autre']
    > &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    version: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<1>;
  };
}

export interface ApiAssistantActionAide extends Struct.CollectionTypeSchema {
  collectionName: 'action_aides';
  info: {
    displayName: "Explication d'action";
    pluralName: 'action-aides';
    singularName: 'action-aide';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    code: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.Text;
    etapes: Schema.Attribute.JSON;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::assistant.action-aide'
    > &
      Schema.Attribute.Private;
    module: Schema.Attribute.String;
    ordre: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<0>;
    publishedAt: Schema.Attribute.DateTime;
    roles: Schema.Attribute.JSON;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiAssistantAssistantConversation
  extends Struct.CollectionTypeSchema {
  collectionName: 'assistant_conversations';
  info: {
    displayName: 'Conversation assistant';
    pluralName: 'assistant-conversations';
    singularName: 'assistant-conversation';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    contexte: Schema.Attribute.JSON;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::assistant.assistant-conversation'
    > &
      Schema.Attribute.Private;
    messages: Schema.Attribute.Relation<
      'oneToMany',
      'api::assistant.assistant-message'
    >;
    publishedAt: Schema.Attribute.DateTime;
    title: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
    user_name: Schema.Attribute.String;
    user_role: Schema.Attribute.String;
  };
}

export interface ApiAssistantAssistantMessage
  extends Struct.CollectionTypeSchema {
  collectionName: 'assistant_messages';
  info: {
    displayName: 'Message assistant';
    pluralName: 'assistant-messages';
    singularName: 'assistant-message';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    content: Schema.Attribute.Text & Schema.Attribute.Required;
    conversation: Schema.Attribute.Relation<
      'manyToOne',
      'api::assistant.assistant-conversation'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::assistant.assistant-message'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.Enumeration<['user', 'assistant']> &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiAssistantAssistantSuggestion
  extends Struct.CollectionTypeSchema {
  collectionName: 'assistant_suggestions';
  info: {
    displayName: 'Suggestion du guide IA';
    pluralName: 'assistant-suggestions';
    singularName: 'assistant-suggestion';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    libelle: Schema.Attribute.String & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::assistant.assistant-suggestion'
    > &
      Schema.Attribute.Private;
    ordre: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<0>;
    prompt: Schema.Attribute.Text & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    roles: Schema.Attribute.JSON;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiAuditActionAuditAction extends Struct.CollectionTypeSchema {
  collectionName: 'journal_actions';
  info: {
    description: 'Trace des actions importantes : mot de passe, visite guid\u00E9e, mouvements.';
    displayName: "Journal d'audit";
    pluralName: 'audit-actions';
    singularName: 'audit-action';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    action: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 50;
      }>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_action: Schema.Attribute.DateTime & Schema.Attribute.Required;
    details: Schema.Attribute.JSON;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::audit-action.audit-action'
    > &
      Schema.Attribute.Private;
    objet: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 50;
      }>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    user_id: Schema.Attribute.Integer & Schema.Attribute.Private;
  };
}

export interface ApiCategoryCategory extends Struct.CollectionTypeSchema {
  collectionName: 'categories';
  info: {
    displayName: 'category';
    pluralName: 'categories';
    singularName: 'category';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    code: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::category.category'
    > &
      Schema.Attribute.Private;
    materiaux: Schema.Attribute.Relation<'oneToMany', 'api::material.material'>;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiDemandeDemande extends Struct.CollectionTypeSchema {
  collectionName: 'demandes';
  info: {
    displayName: 'demande';
    pluralName: 'demandes';
    singularName: 'demande';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_demande: Schema.Attribute.Date & Schema.Attribute.Required;
    date_envoi: Schema.Attribute.Date;
    date_validation: Schema.Attribute.Date;
    demandeur: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
    demandeur_nom: Schema.Attribute.String;
    designation_materiel: Schema.Attribute.String & Schema.Attribute.Required;
    detenteur_fonction: Schema.Attribute.String;
    detenteur_im: Schema.Attribute.String;
    detenteur_nom: Schema.Attribute.String;
    detenteur_port: Schema.Attribute.String;
    direction: Schema.Attribute.Relation<
      'manyToOne',
      'api::direction.direction'
    >;
    fonction: Schema.Attribute.String;
    groupe: Schema.Attribute.String;
    lignes: Schema.Attribute.Component<'demande.ligne', true>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::demande.demande'
    > &
      Schema.Attribute.Private;
    motif: Schema.Attribute.Text;
    motif_rejet: Schema.Attribute.Text;
    mouvements: Schema.Attribute.Relation<
      'oneToMany',
      'api::mouvement.mouvement'
    >;
    observation: Schema.Attribute.Text;
    priorite: Schema.Attribute.Enumeration<['normal', 'urgent', 'critique']> &
      Schema.Attribute.DefaultTo<'normal'>;
    publishedAt: Schema.Attribute.DateTime;
    quantite: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<1>;
    reference: Schema.Attribute.String & Schema.Attribute.Unique;
    service: Schema.Attribute.Relation<'manyToOne', 'api::service.service'>;
    sorties: Schema.Attribute.Relation<'oneToMany', 'api::sortie.sortie'>;
    statut: Schema.Attribute.Enumeration<
      [
        'brouillon',
        'en_attente',
        'en_cours',
        'approuvee',
        'rejetee',
        'preparation',
        'annulee',
        'sortie_effectuee',
      ]
    > &
      Schema.Attribute.DefaultTo<'en_attente'>;
    type: Schema.Attribute.Enumeration<['entree', 'sortie']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'sortie'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    valide_par: Schema.Attribute.String;
  };
}

export interface ApiDirectionDirection extends Struct.CollectionTypeSchema {
  collectionName: 'directions';
  info: {
    displayName: 'direction';
    pluralName: 'directions';
    singularName: 'direction';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    abreviation: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    directeur: Schema.Attribute.String;
    directeur_email: Schema.Attribute.Email;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localisation: Schema.Attribute.String;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::direction.direction'
    > &
      Schema.Attribute.Private;
    nom_direction: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    services: Schema.Attribute.Relation<'oneToMany', 'api::service.service'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiEmployeeEmployee extends Struct.CollectionTypeSchema {
  collectionName: 'employees';
  info: {
    displayName: 'employee';
    pluralName: 'employees';
    singularName: 'employee';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    CIN: Schema.Attribute.String;
    corps: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    email: Schema.Attribute.Email & Schema.Attribute.Required;
    fonction: Schema.Attribute.String;
    im: Schema.Attribute.String & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::employee.employee'
    > &
      Schema.Attribute.Private;
    nom: Schema.Attribute.String;
    phone: Schema.Attribute.String;
    photo: Schema.Attribute.Media<
      'images' | 'files' | 'videos' | 'audios',
      true
    >;
    prenom: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    service: Schema.Attribute.Relation<'manyToOne', 'api::service.service'>;
    sexe: Schema.Attribute.Enumeration<['masculin', 'f\u00E9minin']>;
    statut: Schema.Attribute.Enumeration<['actif', 'inactif', 'cong\u00E9']>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiEntreeLigneEntreeLigne extends Struct.CollectionTypeSchema {
  collectionName: 'entree_lignes';
  info: {
    displayName: 'entreeLigne';
    pluralName: 'entree-lignes';
    singularName: 'entree-ligne';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    designation: Schema.Attribute.String;
    entree: Schema.Attribute.Relation<'manyToOne', 'api::entree.entree'>;
    espece: Schema.Attribute.String;
    etat: Schema.Attribute.Enumeration<['neuf', 'bon', 'moyen', 'defaillant']>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::entree-ligne.entree-ligne'
    > &
      Schema.Attribute.Private;
    materiel: Schema.Attribute.Relation<'manyToOne', 'api::material.material'>;
    montant: Schema.Attribute.Decimal;
    nomenclature: Schema.Attribute.String;
    numero: Schema.Attribute.String;
    numero_ordre: Schema.Attribute.Integer;
    observations: Schema.Attribute.String;
    photos: Schema.Attribute.Media<'images', true>;
    piece_justificative: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    quantite: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<1>;
    reference: Schema.Attribute.String;
    unite: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    valeur_unitaire: Schema.Attribute.Decimal;
  };
}

export interface ApiEntreeEntree extends Struct.CollectionTypeSchema {
  collectionName: 'entrees';
  info: {
    displayName: 'entree';
    pluralName: 'entrees';
    singularName: 'entree';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    adresse_fournisseur: Schema.Attribute.String;
    affectation_chef_service_1: Schema.Attribute.String;
    affectation_chef_service_2: Schema.Attribute.String;
    affectation_depositaire: Schema.Attribute.String;
    bon_livraison: Schema.Attribute.String;
    budget_general: Schema.Attribute.String;
    chef_service_1_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    chef_service_2_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_bon_livraison: Schema.Attribute.Date;
    date_entree: Schema.Attribute.Date & Schema.Attribute.Required;
    date_signature_chef_service_1: Schema.Attribute.String;
    date_signature_chef_service_2: Schema.Attribute.String;
    date_signature_depositaire: Schema.Attribute.String;
    declaration_date: Schema.Attribute.Date;
    declaration_fonction: Schema.Attribute.String;
    declaration_nom: Schema.Attribute.String;
    declaration_signature: Schema.Attribute.String;
    demandeur: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
    depositaire_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    direction: Schema.Attribute.Relation<
      'manyToOne',
      'api::direction.direction'
    >;
    fournisseur: Schema.Attribute.Relation<
      'manyToOne',
      'api::fournisseur.fournisseur'
    >;
    lignes: Schema.Attribute.Relation<
      'oneToMany',
      'api::entree-ligne.entree-ligne'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::entree.entree'
    > &
      Schema.Attribute.Private;
    mouvements: Schema.Attribute.Relation<
      'oneToMany',
      'api::mouvement.mouvement'
    >;
    notes: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    qr_token: Schema.Attribute.String & Schema.Attribute.Unique;
    reference: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    reference_marche: Schema.Attribute.String;
    responsable: Schema.Attribute.String;
    service: Schema.Attribute.Relation<'manyToOne', 'api::service.service'>;
    signataire_chef_service_1: Schema.Attribute.String;
    signataire_chef_service_2: Schema.Attribute.String;
    signataire_depositaire: Schema.Attribute.String;
    statut: Schema.Attribute.Enumeration<
      ['brouillon', 'en_attente', 'verifiee', 'validee', 'rejetee']
    > &
      Schema.Attribute.DefaultTo<'en_attente'>;
    stock_impacte: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    total: Schema.Attribute.Decimal & Schema.Attribute.DefaultTo<0>;
    type_operation: Schema.Attribute.Enumeration<
      ['materiel_en_approvisionnement', 'materiel_en_service']
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiFournisseurFournisseur extends Struct.CollectionTypeSchema {
  collectionName: 'fournisseurs';
  info: {
    displayName: 'fournisseur';
    pluralName: 'fournisseurs';
    singularName: 'fournisseur';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    adresse: Schema.Attribute.String;
    contact: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    email: Schema.Attribute.Email;
    entrees: Schema.Attribute.Relation<'oneToMany', 'api::entree.entree'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::fournisseur.fournisseur'
    > &
      Schema.Attribute.Private;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    telephone: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiJournalActionJournalAction
  extends Struct.CollectionTypeSchema {
  collectionName: 'journal-actions';
  info: {
    displayName: "Journal d'action";
    pluralName: 'journal-actions';
    singularName: 'journal-action';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    action: Schema.Attribute.Enumeration<
      ['ouverte', 'prise_en_charge', 'resolue', 'rejetee']
    > &
      Schema.Attribute.Required;
    ancien_statut: Schema.Attribute.Enumeration<
      ['ouverte', 'en_cours', 'resolue', 'rejetee']
    >;
    anomalie: Schema.Attribute.Relation<'manyToOne', 'api::anomalie.anomalie'> &
      Schema.Attribute.Required;
    auteur: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    > &
      Schema.Attribute.Required;
    commentaire: Schema.Attribute.Text;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date: Schema.Attribute.Date & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::journal-action.journal-action'
    > &
      Schema.Attribute.Private;
    nouveau_statut: Schema.Attribute.Enumeration<
      ['ouverte', 'en_cours', 'resolue', 'rejetee']
    > &
      Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiMaterialMaterial extends Struct.CollectionTypeSchema {
  collectionName: 'materials';
  info: {
    displayName: 'material';
    pluralName: 'materials';
    singularName: 'material';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    categorie: Schema.Attribute.Relation<'manyToOne', 'api::category.category'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    designation: Schema.Attribute.String & Schema.Attribute.Required;
    direction: Schema.Attribute.Relation<
      'manyToOne',
      'api::direction.direction'
    >;
    lignes_entree: Schema.Attribute.Relation<
      'oneToMany',
      'api::entree-ligne.entree-ligne'
    >;
    lignes_sortie: Schema.Attribute.Relation<
      'oneToMany',
      'api::sortie-ligne.sortie-ligne'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localisation: Schema.Attribute.String;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::material.material'
    > &
      Schema.Attribute.Private;
    nomenclature: Schema.Attribute.String;
    observations: Schema.Attribute.Text;
    photos: Schema.Attribute.Media<'images', true>;
    publishedAt: Schema.Attribute.DateTime;
    quantite_stock: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<0>;
    service: Schema.Attribute.Relation<'manyToOne', 'api::service.service'>;
    statut: Schema.Attribute.Enumeration<
      ['en_stock', 'distribue', 'maintenance', 'reforme', 'sortie']
    > &
      Schema.Attribute.DefaultTo<'en_stock'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    valeur_unitaire: Schema.Attribute.Decimal;
  };
}

export interface ApiMouvementMouvement extends Struct.CollectionTypeSchema {
  collectionName: 'mouvements';
  info: {
    displayName: 'mouvement';
    pluralName: 'mouvements';
    singularName: 'mouvement';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    action: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_mouvement: Schema.Attribute.Date & Schema.Attribute.Required;
    demande: Schema.Attribute.Relation<'manyToOne', 'api::demande.demande'>;
    entree: Schema.Attribute.Relation<'manyToOne', 'api::entree.entree'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::mouvement.mouvement'
    > &
      Schema.Attribute.Private;
    materiel: Schema.Attribute.String;
    observations: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    quantite: Schema.Attribute.Integer;
    reference: Schema.Attribute.String & Schema.Attribute.Required;
    sortie: Schema.Attribute.Relation<'manyToOne', 'api::sortie.sortie'>;
    statut: Schema.Attribute.String;
    type: Schema.Attribute.Enumeration<['entree', 'sortie', 'demande']> &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    utilisateur: Schema.Attribute.String;
  };
}

export interface ApiNotificationOutboxNotificationOutbox
  extends Struct.CollectionTypeSchema {
  collectionName: 'notification_outboxes';
  info: {
    description: "File d'attente persistante des notifications (outbox pattern) pour garantir l'idempotence et la reprise apr\u00E8s \u00E9chec des envois SSE.";
    displayName: 'Notification Outbox';
    pluralName: 'notification-outboxes';
    singularName: 'notification-outbox';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    attempts: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<0>;
    cleUnicite: Schema.Attribute.String & Schema.Attribute.Unique;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    demande: Schema.Attribute.Relation<'manyToOne', 'api::demande.demande'>;
    eventType: Schema.Attribute.Enumeration<
      [
        'ordre_pret_distribution',
        'ordre_sortie_autorise',
        'demande_aboutie',
        'nouvelle_demande',
        'preparation_terminee',
        'preparation_rejetee',
        'ordre_a_autoriser',
        'transfert_valide',
      ]
    > &
      Schema.Attribute.Required;
    lastAttemptAt: Schema.Attribute.DateTime;
    lastError: Schema.Attribute.Text;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::notification-outbox.notification-outbox'
    > &
      Schema.Attribute.Private;
    payload: Schema.Attribute.JSON & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    recipientId: Schema.Attribute.Integer;
    recipientRole: Schema.Attribute.String;
    sortie: Schema.Attribute.Relation<'manyToOne', 'api::sortie.sortie'>;
    status: Schema.Attribute.Enumeration<
      ['pending', 'processing', 'sent', 'failed']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'pending'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiNotificationNotification
  extends Struct.CollectionTypeSchema {
  collectionName: 'notifications';
  info: {
    description: 'Content-type factice pour enregistrer la route SSE /api/notifications/stream (flux de notifications push en temps r\u00E9el).';
    displayName: 'Notification';
    pluralName: 'notifications';
    singularName: 'notification';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::notification.notification'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    titre: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiOuvertureExerciceOuvertureExercice
  extends Struct.CollectionTypeSchema {
  collectionName: 'ouverture_exercices';
  info: {
    description: "Stock d'ouverture par nomenclature au 1er janvier d'un exercice (point de d\u00E9part de la reddition de compte)";
    displayName: 'ouvertureExercice';
    pluralName: 'ouverture-exercices';
    singularName: 'ouverture-exercice';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    annee: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          max: 2100;
          min: 2000;
        },
        number
      >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::ouverture-exercice.ouverture-exercice'
    > &
      Schema.Attribute.Private;
    montant_existant: Schema.Attribute.Decimal &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<0>;
    nomenclature: Schema.Attribute.String & Schema.Attribute.Required;
    observations: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiParametreSystemeParametreSysteme
  extends Struct.SingleTypeSchema {
  collectionName: 'parametres_systeme';
  info: {
    displayName: 'Param\u00E8tres syst\u00E8me';
    pluralName: 'parametres-systeme';
    singularName: 'parametre-systeme';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    alert_threshold: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<5>;
    backup_frequency: Schema.Attribute.Enumeration<
      ['hourly', 'daily', 'weekly', 'monthly']
    > &
      Schema.Attribute.DefaultTo<'daily'>;
    company_email: Schema.Attribute.Email &
      Schema.Attribute.DefaultTo<'admin@company.com'>;
    company_name: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'ComptaMatiere'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_format: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'dd/mm/yyyy'>;
    email_notifications: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    language: Schema.Attribute.String & Schema.Attribute.DefaultTo<'fr'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::parametre-systeme.parametre-systeme'
    > &
      Schema.Attribute.Private;
    log_level: Schema.Attribute.Enumeration<
      ['error', 'warn', 'info', 'debug']
    > &
      Schema.Attribute.DefaultTo<'info'>;
    maintenance_mode: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    max_file_size: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<10>;
    max_users: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<100>;
    mini_journal_page_size: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 50;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<10>;
    password_expiry: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 0;
        },
        number
      > &
      Schema.Attribute.DefaultTo<90>;
    publishedAt: Schema.Attribute.DateTime;
    push_notifications: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    session_timeout: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<30>;
    sms_notifications: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    support_email: Schema.Attribute.Email &
      Schema.Attribute.DefaultTo<'support@company.com'>;
    theme: Schema.Attribute.Enumeration<['light', 'dark', 'auto']> &
      Schema.Attribute.DefaultTo<'auto'>;
    timezone: Schema.Attribute.String &
      Schema.Attribute.DefaultTo<'Europe/Paris'>;
    two_factor_enabled: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiRapportRapport extends Struct.SingleTypeSchema {
  collectionName: 'rapport';
  info: {
    displayName: 'rapport';
    pluralName: 'rapports';
    singularName: 'rapport';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::rapport.rapport'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiReceptionLigneReceptionLigne
  extends Struct.CollectionTypeSchema {
  collectionName: 'reception-lignes';
  info: {
    displayName: 'Ligne de r\u00E9ception';
    pluralName: 'reception-lignes';
    singularName: 'reception-ligne';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    etat: Schema.Attribute.Enumeration<['neuf', 'bon', 'moyen', 'defaillant']>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::reception-ligne.reception-ligne'
    > &
      Schema.Attribute.Private;
    materiel: Schema.Attribute.Relation<'manyToOne', 'api::material.material'> &
      Schema.Attribute.Required;
    observations: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    quantite_commandee: Schema.Attribute.Integer & Schema.Attribute.Required;
    quantite_recue: Schema.Attribute.Integer & Schema.Attribute.Required;
    quantite_reliquat: Schema.Attribute.Integer;
    reception: Schema.Attribute.Relation<
      'manyToOne',
      'api::reception.reception'
    > &
      Schema.Attribute.Required;
    sortie_ligne: Schema.Attribute.Relation<
      'manyToOne',
      'api::sortie-ligne.sortie-ligne'
    > &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiReceptionPhysiqueReceptionPhysique
  extends Struct.CollectionTypeSchema {
  collectionName: 'receptions_physiques';
  info: {
    displayName: 'R\u00E9ception physique';
    pluralName: 'receptions-physiques';
    singularName: 'reception-physique';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_reception: Schema.Attribute.Date & Schema.Attribute.Required;
    description_anomalie: Schema.Attribute.Text;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::reception-physique.reception-physique'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    quantite_prevue: Schema.Attribute.Integer & Schema.Attribute.Required;
    quantite_recue: Schema.Attribute.Integer & Schema.Attribute.Required;
    sortie: Schema.Attribute.Relation<'manyToOne', 'api::sortie.sortie'>;
    statut: Schema.Attribute.Enumeration<['conforme', 'anomalie']> &
      Schema.Attribute.DefaultTo<'conforme'>;
    transfert: Schema.Attribute.Relation<
      'manyToOne',
      'api::transfert.transfert'
    >;
    type_anomalie: Schema.Attribute.Enumeration<
      ['manquant', 'endommage', 'incorrect']
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    utilisateur: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ApiReceptionReception extends Struct.CollectionTypeSchema {
  collectionName: 'receptions';
  info: {
    displayName: 'R\u00E9ception physique';
    pluralName: 'receptions';
    singularName: 'reception';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_reception: Schema.Attribute.Date & Schema.Attribute.Required;
    depositaire_fonction: Schema.Attribute.Text & Schema.Attribute.Required;
    depositaire_nom: Schema.Attribute.Text & Schema.Attribute.Required;
    direction: Schema.Attribute.Relation<
      'manyToOne',
      'api::direction.direction'
    > &
      Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::reception.reception'
    > &
      Schema.Attribute.Private;
    numero: Schema.Attribute.Integer & Schema.Attribute.Required;
    observations: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    sortie: Schema.Attribute.Relation<'manyToOne', 'api::sortie.sortie'> &
      Schema.Attribute.Required;
    statut: Schema.Attribute.Enumeration<
      ['en_cours', 'partielle', 'complete', 'annulee']
    > &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    version: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<1>;
  };
}

export interface ApiRemiseDetenteurLigneRemiseDetenteurLigne
  extends Struct.CollectionTypeSchema {
  collectionName: 'remise_detenteur_lignes';
  info: {
    displayName: 'Ligne de remise au d\u00E9tenteur';
    pluralName: 'remises-detenteur-lignes';
    singularName: 'remise-detenteur-ligne';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    designation: Schema.Attribute.String & Schema.Attribute.Required;
    detenteur_fonction: Schema.Attribute.Text;
    detenteur_nom: Schema.Attribute.Text & Schema.Attribute.Required;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::remise-detenteur-ligne.remise-detenteur-ligne'
    > &
      Schema.Attribute.Private;
    observation: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    quantite: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<1>;
    remise: Schema.Attribute.Relation<
      'manyToOne',
      'api::remise-detenteur.remise-detenteur'
    > &
      Schema.Attribute.Required;
    sortie_ligne: Schema.Attribute.Relation<
      'manyToOne',
      'api::sortie-ligne.sortie-ligne'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiRemiseDetenteurRemiseDetenteur
  extends Struct.CollectionTypeSchema {
  collectionName: 'remises_detenteurs';
  info: {
    displayName: 'Remise au d\u00E9tenteur';
    pluralName: 'remises-detenteurs';
    singularName: 'remise-detenteur';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    attestation: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_enregistrement: Schema.Attribute.Text;
    date_reception: Schema.Attribute.Text;
    date_remise: Schema.Attribute.Text;
    demandeur: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.user'
    >;
    demandeur_nom: Schema.Attribute.String;
    direction: Schema.Attribute.String;
    lignes: Schema.Attribute.Relation<
      'oneToMany',
      'api::remise-detenteur-ligne.remise-detenteur-ligne'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::remise-detenteur.remise-detenteur'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    reference: Schema.Attribute.String;
    sortie: Schema.Attribute.Relation<'manyToOne', 'api::sortie.sortie'> &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiServiceService extends Struct.CollectionTypeSchema {
  collectionName: 'services';
  info: {
    displayName: 'service';
    pluralName: 'services';
    singularName: 'service';
  };
  options: {
    draftAndPublish: true;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    depositaire: Schema.Attribute.String;
    description: Schema.Attribute.String;
    direction: Schema.Attribute.Relation<
      'manyToOne',
      'api::direction.direction'
    >;
    employees: Schema.Attribute.Relation<'oneToMany', 'api::employee.employee'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localisation: Schema.Attribute.String;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::service.service'
    > &
      Schema.Attribute.Private;
    nom_service: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    responsable: Schema.Attribute.String;
    responsable_email: Schema.Attribute.Email;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiSessionRoleSessionRole extends Struct.CollectionTypeSchema {
  collectionName: 'session_roles';
  info: {
    description: 'Support technique : ne stocke AUCUNE donn\u00E9e (table vide par construction).';
    displayName: 'session-role';
    pluralName: 'session-roles';
    singularName: 'session-role';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::session-role.session-role'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiSortieLigneSortieLigne extends Struct.CollectionTypeSchema {
  collectionName: 'sortie_lignes';
  info: {
    displayName: 'sortieLigne';
    pluralName: 'sortie-lignes';
    singularName: 'sortie-ligne';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    etat: Schema.Attribute.Enumeration<['neuf', 'bon', 'moyen', 'defaillant']>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::sortie-ligne.sortie-ligne'
    > &
      Schema.Attribute.Private;
    materiel: Schema.Attribute.Relation<'manyToOne', 'api::material.material'>;
    montant: Schema.Attribute.Decimal;
    numero_logistique: Schema.Attribute.Text;
    observations: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    quantite: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<1>;
    sortie: Schema.Attribute.Relation<'manyToOne', 'api::sortie.sortie'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    valeur_unitaire: Schema.Attribute.Decimal;
  };
}

export interface ApiSortieSortie extends Struct.CollectionTypeSchema {
  collectionName: 'sorties';
  info: {
    displayName: 'sortie';
    pluralName: 'sorties';
    singularName: 'sortie';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    beneficiaire: Schema.Attribute.String;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    date_remise: Schema.Attribute.Text;
    date_signature_depositaire: Schema.Attribute.Text;
    date_signature_logistique: Schema.Attribute.Text;
    date_signature_magasinier: Schema.Attribute.Text;
    date_sortie: Schema.Attribute.Date & Schema.Attribute.Required;
    demande: Schema.Attribute.Relation<'manyToOne', 'api::demande.demande'>;
    depositaire_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    detenteur_fonction: Schema.Attribute.Text;
    detenteur_nom: Schema.Attribute.Text;
    direction: Schema.Attribute.Relation<
      'manyToOne',
      'api::direction.direction'
    >;
    justificatif: Schema.Attribute.String;
    lignes: Schema.Attribute.Relation<
      'oneToMany',
      'api::sortie-ligne.sortie-ligne'
    >;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::sortie.sortie'
    > &
      Schema.Attribute.Private;
    logistique_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    magasinier_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    mandataire_nom: Schema.Attribute.Text;
    motif_rejet: Schema.Attribute.Text;
    mouvements: Schema.Attribute.Relation<
      'oneToMany',
      'api::mouvement.mouvement'
    >;
    notifications_validee_envoyees: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    observations: Schema.Attribute.Text;
    pieces_jointes: Schema.Attribute.Media<'images' | 'files', true>;
    publishedAt: Schema.Attribute.DateTime;
    reference: Schema.Attribute.String & Schema.Attribute.Unique;
    remise_detenteur_cloturee: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    remise_detenteur_date: Schema.Attribute.Text;
    responsable: Schema.Attribute.String;
    service: Schema.Attribute.Relation<'manyToOne', 'api::service.service'>;
    signataire_depositaire: Schema.Attribute.Text;
    signataire_logistique: Schema.Attribute.Text;
    signataire_magasinier: Schema.Attribute.Text;
    statut: Schema.Attribute.Enumeration<
      ['demandee', 'en_preparation', 'validee', 'sortie_effectuee', 'annulee']
    > &
      Schema.Attribute.DefaultTo<'demandee'>;
    stock_impacte: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface ApiTransfertTransfert extends Struct.CollectionTypeSchema {
  collectionName: 'transferts';
  info: {
    description: "Transfert d'un mat\u00E9riel vers une autre Direction (workflow 3 validations)";
    displayName: 'Transfert';
    pluralName: 'transferts';
    singularName: 'transfert';
  };
  options: {
    draftAndPublish: false;
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    createur: Schema.Attribute.String;
    createur_email: Schema.Attribute.String;
    date: Schema.Attribute.Date & Schema.Attribute.Required;
    date_signature_depositaire: Schema.Attribute.String;
    date_signature_logistique: Schema.Attribute.String;
    date_signature_responsable_transfert: Schema.Attribute.String;
    depositaire: Schema.Attribute.String;
    depositaire_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    direction: Schema.Attribute.String;
    direction_destinataire: Schema.Attribute.String;
    historique: Schema.Attribute.JSON;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'api::transfert.transfert'
    > &
      Schema.Attribute.Private;
    logistique: Schema.Attribute.String;
    logistique_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    materiel: Schema.Attribute.String;
    materiel_reference: Schema.Attribute.String;
    motif: Schema.Attribute.String;
    nomenclature: Schema.Attribute.String;
    observation: Schema.Attribute.Text;
    publishedAt: Schema.Attribute.DateTime;
    qr_token: Schema.Attribute.String & Schema.Attribute.Unique;
    quantite: Schema.Attribute.Integer & Schema.Attribute.DefaultTo<1>;
    reference: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    responsable_transfert: Schema.Attribute.String;
    responsable_transfert_signed: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    service_destinataire: Schema.Attribute.String;
    service_source: Schema.Attribute.String;
    signataire_depositaire: Schema.Attribute.String;
    signataire_logistique: Schema.Attribute.String;
    signataire_responsable_transfert: Schema.Attribute.String;
    statut: Schema.Attribute.Enumeration<['en_attente', 'validee']> &
      Schema.Attribute.DefaultTo<'en_attente'>;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    valeur_unitaire: Schema.Attribute.Decimal;
  };
}

export interface PluginContentReleasesRelease
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_releases';
  info: {
    displayName: 'Release';
    pluralName: 'releases';
    singularName: 'release';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    actions: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release-action'
    >;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    publishedAt: Schema.Attribute.DateTime;
    releasedAt: Schema.Attribute.DateTime;
    scheduledAt: Schema.Attribute.DateTime;
    status: Schema.Attribute.Enumeration<
      ['ready', 'blocked', 'failed', 'done', 'empty']
    > &
      Schema.Attribute.Required;
    timezone: Schema.Attribute.String;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginContentReleasesReleaseAction
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_release_actions';
  info: {
    displayName: 'Release Action';
    pluralName: 'release-actions';
    singularName: 'release-action';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    contentType: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    entryDocumentId: Schema.Attribute.String;
    isEntryValid: Schema.Attribute.Boolean;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::content-releases.release-action'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    release: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::content-releases.release'
    >;
    type: Schema.Attribute.Enumeration<['publish', 'unpublish']> &
      Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginI18NLocale extends Struct.CollectionTypeSchema {
  collectionName: 'i18n_locale';
  info: {
    collectionName: 'locales';
    description: '';
    displayName: 'Locale';
    pluralName: 'locales';
    singularName: 'locale';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    code: Schema.Attribute.String & Schema.Attribute.Unique;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::i18n.locale'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.SetMinMax<
        {
          max: 50;
          min: 1;
        },
        number
      >;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginReviewWorkflowsWorkflow
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_workflows';
  info: {
    description: '';
    displayName: 'Workflow';
    name: 'Workflow';
    pluralName: 'workflows';
    singularName: 'workflow';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    contentTypes: Schema.Attribute.JSON &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'[]'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    stageRequiredToPublish: Schema.Attribute.Relation<
      'oneToOne',
      'plugin::review-workflows.workflow-stage'
    >;
    stages: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow-stage'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginReviewWorkflowsWorkflowStage
  extends Struct.CollectionTypeSchema {
  collectionName: 'strapi_workflows_stages';
  info: {
    description: '';
    displayName: 'Stages';
    name: 'Workflow Stage';
    pluralName: 'workflow-stages';
    singularName: 'workflow-stage';
  };
  options: {
    draftAndPublish: false;
    version: '1.1.0';
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    color: Schema.Attribute.String & Schema.Attribute.DefaultTo<'#4945FF'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::review-workflows.workflow-stage'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String;
    permissions: Schema.Attribute.Relation<'manyToMany', 'admin::permission'>;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    workflow: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::review-workflows.workflow'
    >;
  };
}

export interface PluginUploadFile extends Struct.CollectionTypeSchema {
  collectionName: 'files';
  info: {
    description: '';
    displayName: 'File';
    pluralName: 'files';
    singularName: 'file';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    alternativeText: Schema.Attribute.Text;
    caption: Schema.Attribute.Text;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    ext: Schema.Attribute.String;
    focalPoint: Schema.Attribute.JSON;
    folder: Schema.Attribute.Relation<'manyToOne', 'plugin::upload.folder'> &
      Schema.Attribute.Private;
    folderPath: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    formats: Schema.Attribute.JSON;
    hash: Schema.Attribute.String & Schema.Attribute.Required;
    height: Schema.Attribute.Integer;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::upload.file'
    > &
      Schema.Attribute.Private;
    mime: Schema.Attribute.String & Schema.Attribute.Required;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    previewUrl: Schema.Attribute.Text;
    provider: Schema.Attribute.String & Schema.Attribute.Required;
    provider_metadata: Schema.Attribute.JSON;
    publishedAt: Schema.Attribute.DateTime;
    related: Schema.Attribute.Relation<'morphToMany'>;
    size: Schema.Attribute.Decimal & Schema.Attribute.Required;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    url: Schema.Attribute.Text & Schema.Attribute.Required;
    width: Schema.Attribute.Integer;
  };
}

export interface PluginUploadFolder extends Struct.CollectionTypeSchema {
  collectionName: 'upload_folders';
  info: {
    displayName: 'Folder';
    pluralName: 'folders';
    singularName: 'folder';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    children: Schema.Attribute.Relation<'oneToMany', 'plugin::upload.folder'>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    files: Schema.Attribute.Relation<'oneToMany', 'plugin::upload.file'>;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::upload.folder'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    parent: Schema.Attribute.Relation<'manyToOne', 'plugin::upload.folder'>;
    path: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 1;
      }>;
    pathId: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.Unique;
    publishedAt: Schema.Attribute.DateTime;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginUsersPermissionsPermission
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_permissions';
  info: {
    description: '';
    displayName: 'Permission';
    name: 'permission';
    pluralName: 'permissions';
    singularName: 'permission';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    action: Schema.Attribute.String & Schema.Attribute.Required;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.permission'
    > &
      Schema.Attribute.Private;
    publishedAt: Schema.Attribute.DateTime;
    role: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.role'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
  };
}

export interface PluginUsersPermissionsRole
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_roles';
  info: {
    description: '';
    displayName: 'Role';
    name: 'role';
    pluralName: 'roles';
    singularName: 'role';
  };
  options: {
    draftAndPublish: false;
  };
  pluginOptions: {
    'content-manager': {
      visible: false;
    };
    'content-type-builder': {
      visible: false;
    };
  };
  attributes: {
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    description: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.role'
    > &
      Schema.Attribute.Private;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 3;
      }>;
    permissions: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.permission'
    >;
    publishedAt: Schema.Attribute.DateTime;
    type: Schema.Attribute.String & Schema.Attribute.Unique;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    users: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.user'
    >;
  };
}

export interface PluginUsersPermissionsUser
  extends Struct.CollectionTypeSchema {
  collectionName: 'up_users';
  info: {
    description: '';
    displayName: 'User';
    name: 'user';
    pluralName: 'users';
    singularName: 'user';
  };
  options: {
    draftAndPublish: false;
    timestamps: true;
  };
  attributes: {
    aide_auto_faite: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    blocked: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    confirmationToken: Schema.Attribute.String & Schema.Attribute.Private;
    confirmed: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    createdAt: Schema.Attribute.DateTime;
    createdBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    department: Schema.Attribute.String;
    direction: Schema.Attribute.Relation<
      'manyToOne',
      'api::direction.direction'
    >;
    email: Schema.Attribute.Email &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    fonction: Schema.Attribute.String;
    locale: Schema.Attribute.String & Schema.Attribute.Private;
    localizations: Schema.Attribute.Relation<
      'oneToMany',
      'plugin::users-permissions.user'
    > &
      Schema.Attribute.Private;
    mdp_change: Schema.Attribute.Boolean &
      Schema.Attribute.Private &
      Schema.Attribute.DefaultTo<false>;
    mustChangePassword: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<false>;
    password: Schema.Attribute.Password &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 6;
      }>;
    phone: Schema.Attribute.String;
    provider: Schema.Attribute.String;
    publishedAt: Schema.Attribute.DateTime;
    resetPasswordToken: Schema.Attribute.String & Schema.Attribute.Private;
    role: Schema.Attribute.Relation<
      'manyToOne',
      'plugin::users-permissions.role'
    >;
    updatedAt: Schema.Attribute.DateTime;
    updatedBy: Schema.Attribute.Relation<'oneToOne', 'admin::user'> &
      Schema.Attribute.Private;
    username: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.Unique &
      Schema.Attribute.SetMinMaxLength<{
        minLength: 3;
      }>;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ContentTypeSchemas {
      'admin::api-token': AdminApiToken;
      'admin::api-token-permission': AdminApiTokenPermission;
      'admin::permission': AdminPermission;
      'admin::role': AdminRole;
      'admin::session': AdminSession;
      'admin::transfer-token': AdminTransferToken;
      'admin::transfer-token-permission': AdminTransferTokenPermission;
      'admin::user': AdminUser;
      'api::aide.aide': ApiAideAide;
      'api::anomalie.anomalie': ApiAnomalieAnomalie;
      'api::assistant.action-aide': ApiAssistantActionAide;
      'api::assistant.assistant-conversation': ApiAssistantAssistantConversation;
      'api::assistant.assistant-message': ApiAssistantAssistantMessage;
      'api::assistant.assistant-suggestion': ApiAssistantAssistantSuggestion;
      'api::audit-action.audit-action': ApiAuditActionAuditAction;
      'api::category.category': ApiCategoryCategory;
      'api::demande.demande': ApiDemandeDemande;
      'api::direction.direction': ApiDirectionDirection;
      'api::employee.employee': ApiEmployeeEmployee;
      'api::entree-ligne.entree-ligne': ApiEntreeLigneEntreeLigne;
      'api::entree.entree': ApiEntreeEntree;
      'api::fournisseur.fournisseur': ApiFournisseurFournisseur;
      'api::journal-action.journal-action': ApiJournalActionJournalAction;
      'api::material.material': ApiMaterialMaterial;
      'api::mouvement.mouvement': ApiMouvementMouvement;
      'api::notification-outbox.notification-outbox': ApiNotificationOutboxNotificationOutbox;
      'api::notification.notification': ApiNotificationNotification;
      'api::ouverture-exercice.ouverture-exercice': ApiOuvertureExerciceOuvertureExercice;
      'api::parametre-systeme.parametre-systeme': ApiParametreSystemeParametreSysteme;
      'api::rapport.rapport': ApiRapportRapport;
      'api::reception-ligne.reception-ligne': ApiReceptionLigneReceptionLigne;
      'api::reception-physique.reception-physique': ApiReceptionPhysiqueReceptionPhysique;
      'api::reception.reception': ApiReceptionReception;
      'api::remise-detenteur-ligne.remise-detenteur-ligne': ApiRemiseDetenteurLigneRemiseDetenteurLigne;
      'api::remise-detenteur.remise-detenteur': ApiRemiseDetenteurRemiseDetenteur;
      'api::service.service': ApiServiceService;
      'api::session-role.session-role': ApiSessionRoleSessionRole;
      'api::sortie-ligne.sortie-ligne': ApiSortieLigneSortieLigne;
      'api::sortie.sortie': ApiSortieSortie;
      'api::transfert.transfert': ApiTransfertTransfert;
      'plugin::content-releases.release': PluginContentReleasesRelease;
      'plugin::content-releases.release-action': PluginContentReleasesReleaseAction;
      'plugin::i18n.locale': PluginI18NLocale;
      'plugin::review-workflows.workflow': PluginReviewWorkflowsWorkflow;
      'plugin::review-workflows.workflow-stage': PluginReviewWorkflowsWorkflowStage;
      'plugin::upload.file': PluginUploadFile;
      'plugin::upload.folder': PluginUploadFolder;
      'plugin::users-permissions.permission': PluginUsersPermissionsPermission;
      'plugin::users-permissions.role': PluginUsersPermissionsRole;
      'plugin::users-permissions.user': PluginUsersPermissionsUser;
    }
  }
}
