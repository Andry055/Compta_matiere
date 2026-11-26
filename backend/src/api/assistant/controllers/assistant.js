'use strict';

/**
 * Contrôleur de l'assistant IA.
 *
 * Toutes les routes exigent un jeton. Chaque conversation appartient à
 * l'utilisateur qui l'a créée : les lectures et suppressions sont filtrées
 * par `ctx.state.user.id`, jamais par un identifiant fourni par le client.
 */

const service = require('../services/assistant');
const { getRoleCode } = require('../../../utils/roleGuard');

const ACTION_AIDE_UID = 'api::assistant.action-aide';
const SUGGESTION_UID = 'api::assistant.assistant-suggestion';

function erreur(ctx, status, code, message) {
  ctx.status = status;
  ctx.body = { error: { status, name: code, message } };
  return ctx.body;
}

function utilisateurCourant(ctx) {
  return ctx.state && ctx.state.user && ctx.state.user.id ? ctx.state.user : null;
}

/** Convertit une erreur du service en réponse HTTP exploitable. */
function repondreErreur(ctx, e) {
  const code = e && e.code;
  if (code === 'ASSISTANT_NON_CONFIGURE') {
    return erreur(ctx, 503, 'AssistantNonConfigure', e.message);
  }
  if (code === 'MESSAGE_VIDE' || code === 'MESSAGE_TROP_LONG') {
    return erreur(ctx, 400, 'ValidationError', e.message);
  }
  if (code === 'CONVERSATION_INTROUVABLE') {
    return erreur(ctx, 404, 'NotFoundError', e.message);
  }
  strapi.log.error(`[assistant] ${e && e.stack ? e.stack : e}`);
  return erreur(
    ctx,
    500,
    'AssistantError',
    "L'assistant est momentanément indisponible. Réessayez plus tard."
  );
}

module.exports = {
  /**
   * POST /api/assistant/chat
   * Corps : { conversationId?: string, message: string }
   * → { data: { conversationId, reply } }
   */
  async chat(ctx) {
    const user = utilisateurCourant(ctx);
    if (!user) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Authentification requise.');
    }

    const body =
      (ctx.request.body && ctx.request.body.data) || ctx.request.body || {};
    try {
      const resultat = await service.envoyerMessage(strapi, user, {
        conversationId: body.conversationId,
        message: body.message,
      });
      // Le front attend `conversationId` (et non `conversationDocumentId`).
      return {
        data: {
          conversationId: resultat.conversationDocumentId,
          reply: resultat.reply,
          mode: resultat.mode,
        },
      };
    } catch (e) {
      return repondreErreur(ctx, e);
    }
  },

  /**
   * GET /api/assistant/aides
   * Explications des actions autorisées pour le rôle connecté.
   * → { data: [{ code, titre, module, description, etapes, ordre }] }
   */
  async aides(ctx) {
    const user = utilisateurCourant(ctx);
    if (!user) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Authentification requise.');
    }

    const role = (await getRoleCode(strapi, user.id)) || 'authenticated';
    const rows = await strapi.db.query(ACTION_AIDE_UID).findMany({
      orderBy: { ordre: 'asc' },
      limit: 200,
    });

    return {
      data: (rows || [])
        .filter((row) => {
          if (!Array.isArray(row.roles) || row.roles.length === 0) return true;
          return row.roles.includes(role) || row.roles.includes('*');
        })
        .map((row) => ({
          code: row.code,
          titre: row.titre,
          module: row.module || '',
          description: row.description || '',
          etapes: Array.isArray(row.etapes) ? row.etapes : [],
          ordre: row.ordre || 0,
        })),
    };
  },

  /**
   * GET /api/assistant/suggestions
   * Questions de départ du pop-up IA, filtrées par rôle.
   * → { data: [{ libelle, prompt, ordre }] }
   */
  async suggestions(ctx) {
    const user = utilisateurCourant(ctx);
    if (!user) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Authentification requise.');
    }

    const role = (await getRoleCode(strapi, user.id)) || 'authenticated';
    const rows = await strapi.db.query(SUGGESTION_UID).findMany({
      orderBy: { ordre: 'asc' },
      limit: 100,
    });

    return {
      data: (rows || [])
        .filter((row) => {
          if (!Array.isArray(row.roles) || row.roles.length === 0) return true;
          return row.roles.includes(role) || row.roles.includes('*');
        })
        .slice(0, 8)
        .map((row) => ({
          libelle: row.libelle,
          prompt: row.prompt,
          ordre: row.ordre || 0,
        })),
    };
  },

  /**
   * GET /api/assistant/conversations
   * → { data: [{ documentId, title, updatedAt }] }
   */
  async conversations(ctx) {
    const user = utilisateurCourant(ctx);
    if (!user) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Authentification requise.');
    }

    const rows = await strapi.db.query(service.CONVERSATION_UID).findMany({
      where: { user: { id: user.id } },
      orderBy: { updatedAt: 'desc' },
      limit: 50,
    });

    return {
      data: (rows || []).map((row) => ({
        documentId: row.documentId,
        title: row.title || 'Conversation',
        updatedAt: row.updatedAt,
      })),
    };
  },

  /**
   * GET /api/assistant/conversations/:documentId
   * → { data: { documentId, title, messages: [{ id, role, content, createdAt }] } }
   */
  async conversation(ctx) {
    const user = utilisateurCourant(ctx);
    if (!user) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Authentification requise.');
    }

    const documentId = ctx.params && ctx.params.documentId;
    const conversation = await strapi.db
      .query(service.CONVERSATION_UID)
      .findOne({
        where: { documentId, user: { id: user.id } },
      });
    if (!conversation) {
      return erreur(ctx, 404, 'NotFoundError', 'Conversation introuvable.');
    }

    const messages = await strapi.db.query(service.MESSAGE_UID).findMany({
      where: { conversation: conversation.id },
      orderBy: { createdAt: 'asc' },
    });

    return {
      data: {
        documentId: conversation.documentId,
        title: conversation.title || 'Conversation',
        messages: (messages || []).map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          createdAt: m.createdAt,
        })),
      },
    };
  },

  /**
   * DELETE /api/assistant/conversations/:documentId
   * → { data: { ok: true } }
   */
  async supprimerConversation(ctx) {
    const user = utilisateurCourant(ctx);
    if (!user) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Authentification requise.');
    }

    const documentId = ctx.params && ctx.params.documentId;
    const conversation = await strapi.db
      .query(service.CONVERSATION_UID)
      .findOne({
        where: { documentId, user: { id: user.id } },
      });
    if (!conversation) {
      return erreur(ctx, 404, 'NotFoundError', 'Conversation introuvable.');
    }

    await strapi.db.query(service.MESSAGE_UID).deleteMany({
      where: { conversation: conversation.id },
    });
    await strapi.db
      .query(service.CONVERSATION_UID)
      .delete({ where: { id: conversation.id } });

    return { data: { ok: true } };
  },
};
