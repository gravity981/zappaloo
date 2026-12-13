// The icons of the discovery log (QST-09, MAP-39, story 7.3g): admins upload and remove the icon of a quest and of a
// collectible set (audited with ids only); guests load them like the achievements' pictures, with the guard of the log.
import fp from "fastify-plugin";
import { z } from "zod";
import {
  discoveryIconRequestSchema,
  questsAdminSchema,
  worldCollectiblesAdminSchema,
} from "@zappaloo/shared";
import type { FastifyReply } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { DiscoveryIconError } from "../world/discovery-icons.ts";
import type { DiscoveryIconService } from "../world/discovery-icons.ts";
import type { QuestService } from "../world/quest-service.ts";
import type { WorldService } from "../world/service.ts";
import { requireRole, signedIn } from "./auth.ts";
import { worldGuestAccess } from "./world-access.ts";

const noQuery = z.strictObject({});
const noBody = z.null().optional();
const errorBody = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
const idParams = z.strictObject({ id: z.string().min(1).max(60) });
const setParams = z.strictObject({ set: z.string().min(1).max(60) });

const STATUS = {
  quest_not_found: 404,
  set_not_found: 404,
  icon_not_found: 404,
  icon_too_large: 413,
  icon_type: 415,
  icon_invalid: 422,
} as const;

interface DiscoveryIconOptions {
  icons: DiscoveryIconService;
  quests: QuestService;
  world: WorldService;
}

const discoveryIconPlugin: FastifyPluginAsyncZod<DiscoveryIconOptions> = (
  app,
  { icons, quests, world },
) => {
  const admin = { preHandler: requireRole("admin") };
  const actor = (request: Parameters<typeof signedIn>[0]) =>
    `user:${String(signedIn(request).user.id)}`;
  const refused = { 404: errorBody, 413: errorBody, 415: errorBody, 422: errorBody };

  /** A refused change as the error body with its status; anything else is not ours to answer. */
  const fail = async (reply: FastifyReply, error: unknown) => {
    if (error instanceof DiscoveryIconError) {
      return await reply
        .status(STATUS[error.code] as 404)
        .send({ error: { code: error.code, message: error.message } });
    }
    throw error;
  };

  // The icon travels as Base64 in the body: 100 KB become about 137 KB, well under the default body limit.
  app.put(
    "/api/admin/world/quests/:id/icon",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams,
        body: discoveryIconRequestSchema,
        response: { 200: questsAdminSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        await icons.set("quest", request.params.id, request.body.icon, actor(request));
        return await reply.send(quests.list());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.delete(
    "/api/admin/world/quests/:id/icon",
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
        icons.remove("quest", request.params.id, actor(request));
        return await reply.send(quests.list());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.put(
    "/api/admin/world/collectible-sets/:set/icon",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: setParams,
        body: discoveryIconRequestSchema,
        response: { 200: worldCollectiblesAdminSchema, ...refused },
      },
    },
    async (request, reply) => {
      try {
        await icons.set("set", request.params.set, request.body.icon, actor(request));
        return await reply.send(world.adminCollectibles());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.delete(
    "/api/admin/world/collectible-sets/:set/icon",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: setParams,
        body: noBody,
        response: { 200: worldCollectiblesAdminSchema, 404: errorBody },
      },
    },
    async (request, reply) => {
      try {
        icons.remove("set", request.params.set, actor(request));
        return await reply.send(world.adminCollectibles());
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  // The icon of a quest or a set for the log; the version in the address lets the browser keep it (a new icon is a new
  // address), like the achievements' pictures. Same guard as the log (MAP-19).
  app.get(
    "/api/world/discovery-icons/:kind/:id",
    {
      preHandler: worldGuestAccess(world),
      schema: {
        querystring: z.strictObject({ v: z.string().max(20).optional() }),
        params: z.strictObject({ kind: z.enum(["quest", "set"]), id: z.string().min(1).max(60) }),
      },
    },
    async (request, reply) => {
      const icon = world.discoveryIcon(request.params.kind, request.params.id);
      if (icon === undefined) {
        return await reply.status(404).send({ error: { code: "no_icon", message: "no icon" } });
      }
      return await reply
        .header("content-type", icon.mime)
        .header("x-content-type-options", "nosniff")
        .header("cache-control", "private, max-age=31536000, immutable")
        .send(icon.bytes);
    },
  );

  return Promise.resolve();
};

export const discoveryIconRoutes = fp(discoveryIconPlugin, { name: "discovery-icons" });
