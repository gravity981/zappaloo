// The achievements editor (sw-architecture.md 3.9, ACH-06): admins create, order, edit and delete the achievements on
// the page "Erfolge", and reset the guests one person has met (ACH-09). The guests' list and the pictures are served
// by the world routes (ACH-01).
import fp from "fastify-plugin";
import { z } from "zod";
import {
  achievementCreatedSchema,
  achievementOrderRequestSchema,
  achievementRequestSchema,
  achievementsAdminSchema,
  guestsMetPeopleSchema,
} from "@zappaloo/shared";
import type { FastifyReply } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { AchievementError } from "../world/achievement-service.ts";
import type { AchievementService } from "../world/achievement-service.ts";
import type { GuestsMetService } from "../world/guests-met.ts";
import { requireRole, signedIn } from "./auth.ts";

const noQuery = z.strictObject({});
const noBody = z.null().optional();
const errorBody = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const idParams = z.strictObject({ id: z.string().min(1).max(80) });

const STATUS = {
  achievement_not_found: 404,
  achievement_limit: 422,
  achievement_trigger_not_found: 422,
  achievement_trigger_taken: 409,
  achievement_icon_required: 422,
  icon_too_large: 413,
  icon_type: 415,
  icon_invalid: 422,
  achievement_invalid: 422,
  user_not_found: 404,
} as const;

const PATH = "/api/admin/achievements";

interface AchievementOptions {
  achievements: AchievementService;
  guestsMet: GuestsMetService;
}

const achievementPlugin: FastifyPluginAsyncZod<AchievementOptions> = (
  app,
  { achievements, guestsMet },
) => {
  const admin = { preHandler: requireRole("admin") };
  const actor = (request: Parameters<typeof signedIn>[0]) =>
    `user:${String(signedIn(request).user.id)}`;
  const refused = {
    404: errorBody,
    409: errorBody,
    413: errorBody,
    415: errorBody,
    422: errorBody,
  };

  /** A refused change as the error body with its status; anything else is not ours to answer. */
  const fail = async (reply: FastifyReply, error: unknown) => {
    if (error instanceof AchievementError) {
      return await reply
        .status(STATUS[error.code] as 404)
        .send({ error: { code: error.code, message: error.message } });
    }
    throw error;
  };

  app.get(
    PATH,
    { ...admin, schema: { querystring: noQuery, response: { 200: achievementsAdminSchema } } },
    () => achievements.list(),
  );

  // The people who have met guests in the world, with how many: whom the admin can reset (ACH-09).
  app.get(
    `${PATH}/guests-met`,
    { ...admin, schema: { querystring: noQuery, response: { 200: guestsMetPeopleSchema } } },
    () => ({ people: guestsMet.people() }),
  );

  // The admin resets the guests one person has met; their achievements "Gäste kennengelernt" lock again (ACH-09).
  app.delete(
    `${PATH}/guests-met/:userId`,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: z.strictObject({ userId: z.coerce.number().int().positive() }),
        body: noBody,
        response: { 200: guestsMetPeopleSchema, 404: errorBody },
      },
    },
    async (request, reply) => {
      try {
        guestsMet.reset(request.params.userId, actor(request));
        return await reply.send({ people: guestsMet.people() });
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.post(
    PATH,
    {
      ...admin,
      // The icon travels as Base64 in the body: 100 KB become about 137 KB, well under the default body limit.
      schema: {
        querystring: noQuery,
        body: achievementRequestSchema,
        response: { 200: achievementCreatedSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        const id = await achievements.create(request.body, actor(request));
        return await reply.send({ id, ...achievements.list() });
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  // Registered before `/:id`, which would otherwise take "order" as an achievement id.
  app.put(
    `${PATH}/order`,
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: achievementOrderRequestSchema,
        response: { 200: achievementsAdminSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        achievements.order(request.body.ids, actor(request));
        return await reply.send(achievements.list());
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
        body: achievementRequestSchema,
        response: { 200: achievementsAdminSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        await achievements.update(request.params.id, request.body, actor(request));
        return await reply.send(achievements.list());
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
        response: { 200: achievementsAdminSchema, 404: errorBody },
      },
    },
    async (request, reply) => {
      try {
        achievements.delete(request.params.id, actor(request));
        return await reply.send(achievements.list());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  return Promise.resolve();
};

export const achievementRoutes = fp(achievementPlugin, { name: "achievements" });
