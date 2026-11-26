'use strict';

/**
 * Routes de l'assistant IA.
 *
 * Aucune route n'est publique : elles ne portent pas `auth: false`. Les
 * permissions `api::assistant.assistant.*` sont accordées aux rôles métier
 * dans le bootstrap (backend/src/index.js).
 */

module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/assistant/chat',
      handler: 'assistant.chat',
    },
    {
      method: 'GET',
      path: '/assistant/aides',
      handler: 'assistant.aides',
    },
    {
      method: 'GET',
      path: '/assistant/suggestions',
      handler: 'assistant.suggestions',
    },
    {
      method: 'GET',
      path: '/assistant/conversations',
      handler: 'assistant.conversations',
    },
    {
      method: 'GET',
      path: '/assistant/conversations/:documentId',
      handler: 'assistant.conversation',
    },
    {
      method: 'DELETE',
      path: '/assistant/conversations/:documentId',
      handler: 'assistant.supprimerConversation',
    },
  ],
};
