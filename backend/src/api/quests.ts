// The quest editor (sw-architecture.md 3.10, QST-01, QST-07): admins create, order, edit and delete the quests in
// Erlebniswelt › Quests, list the guests with progress in a quest and reset one quest of one guest. Guests never read
// quests: they only see what the quests change in the game.
import fp from "fastify-plugin";
import { z } from "zod";
import {
  questCreatedSchema,
  questGuestsSchema,
  questOrderRequestSchema,
  questRequestSchema,
  questsAdminSchema,
} from "@zappaloo/shared";
import type { FastifyReply } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { QuestError } from "../world/quest-service.ts";
import type { QuestService } from "../world/quest-service.ts";
import { requireRole, signedIn } from "./auth.ts";

const noQuery = z.strictObject({});
const noBody = z.null().optional();
const errorBody = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const idParams = z.strictObject({ id: z.string().min(1).max(60) });

const STATUS = {
  quest_not_found: 404,
  user_not_found: 404,
  quest_limit: 422,
  quest_object_not_found: 422,
  quest_collectible_taken: 409,
  quest_dialogue_not_found: 422,
  quest_invalid: 422,
} as const;

const PATH = "/api/admin/world/quests";

interface QuestOptions {
  quests: QuestService;
}

const questPlugin: FastifyPluginAsyncZod<QuestOptions> = (app, { quests }) => {
  const admin = { preHandler: requireRole("admin") };
  const actor = (request: Parameters<typeof signedIn>[0]) =>
    `user:${String(signedIn(request).user.id)}`;
  const refused = { 404: errorBody, 409: errorBody, 422: errorBody };

  /** A refused change as the error body with its status; anything else is not ours to answer. */
  const fail = async (reply: FastifyReply, error: unknown) => {
    if (error instanceof QuestError) {
      return await reply
        .status(STATUS[error.code] as 404)
        .send({ error: { code: error.code, message: error.message } });
    }
    throw error;
  };

  app.get(
    PATH,
    { ...admin, schema: { querystring: noQuery, response: { 200: questsAdminSchema } } },
    () => quests.list(),
  );

  app.post(
    PATH,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: questRequestSchema,
        response: { 200: questCreatedSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        const id = quests.create(request.body, actor(request));
        return await reply.send({ id, ...quests.list() });
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  // Registered before `/:id`, which would otherwise take "order" as a quest id.
  app.put(
    `${PATH}/order`,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: questOrderRequestSchema,
        response: { 200: questsAdminSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        quests.order(request.body.ids, actor(request));
        return await reply.send(quests.list());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.put(
    `${PATH}/:id`,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams,
        body: questRequestSchema,
        response: { 200: questsAdminSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        quests.update(request.params.id, request.body, actor(request));
        return await reply.send(quests.list());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.delete(
    `${PATH}/:id`,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams,
        body: noBody,
        response: { 200: questsAdminSchema, 404: errorBody },
      },
    },
    async (request, reply) => {
      try {
        quests.delete(request.params.id, actor(request));
        return await reply.send(quests.list());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  // The guests with progress in a quest, and the reset of a guest's quest (QST-07, audited with ids only).
  app.get(
    `${PATH}/:id/guests`,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams,
        response: { 200: questGuestsSchema, 404: errorBody },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(quests.guests(request.params.id));
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.delete(
    `${PATH}/:id/guests/:user`,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams.extend({ user: z.coerce.number().int().positive() }),
        body: noBody,
        response: { 200: questGuestsSchema, 404: errorBody },
      },
    },
    async (request, reply) => {
      try {
        quests.reset(request.params.id, request.params.user, actor(request));
        return await reply.send(quests.guests(request.params.id));
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  return Promise.resolve();
};

export const questRoutes = fp(questPlugin, { name: "quests" });
