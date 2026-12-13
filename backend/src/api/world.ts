// The world of the event (sw-architecture.md 14.4, MAP-05, MAP-09, MAP-10): the admin imports a world
// package as a whole, reads the worlds, and rolls back. Players load the active world and its maps,
// tilesets and avatar sprites; sign-in and the closed-platform gate apply as for every /api route.
import fp from "fastify-plugin";
import { z } from "zod";
import {
  achievementsResponseSchema,
  collectibleSetSettingsRequestSchema,
  collectResponseSchema,
  discoveriesReadRequestSchema,
  discoveriesSchema,
  publicWorldSchema,
  talkResponseSchema,
  WORLD_ATLAS_INDEX,
  WORLD_LIMITS,
  worldActionRequestSchema,
  worldGuestAccessRequestSchema,
  worldIndicatorRequestSchema,
  worldCollectiblesAdminSchema,
  worldObjectsSchema,
  worldRefusalSchema,
  worldStatusSchema,
  worldWelcomeRequestSchema,
} from "@zappaloo/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { NoPreviousWorld, WorldObjectError, WorldRefused } from "../world/service.ts";
import type { WorldService } from "../world/service.ts";
import { requireRole, signedIn } from "./auth.ts";
import { worldGuestAccess } from "./world-access.ts";

const noQuery = z.strictObject({});
const noBody = z.null().optional();

/** The media type of a world package: a gzip-compressed tar archive (14.4). */
export const WORLD_MEDIA_TYPE = "application/vnd.zappaloo.world";

const CONTENT_TYPES: Record<string, string> = {
  json: "application/json; charset=utf-8",
  png: "image/png",
  gif: "image/gif",
  mp3: "audio/mpeg",
};

interface WorldOptions {
  world: WorldService;
}

const worldPlugin: FastifyPluginAsyncZod<WorldOptions> = (app, { world }) => {
  const admin = { preHandler: requireRole("admin") };
  const actor = (request: Parameters<typeof signedIn>[0]) =>
    `user:${String(signedIn(request).user.id)}`;

  // A package is sent as its own bytes; a larger body is answered with 413 before it is read.
  app.addContentTypeParser(
    WORLD_MEDIA_TYPE,
    { parseAs: "buffer", bodyLimit: WORLD_LIMITS.archiveBytes },
    (_request, body, done) => {
      done(null, body);
    },
  );

  app.get(
    "/api/admin/world",
    { ...admin, schema: { querystring: noQuery, response: { 200: worldStatusSchema } } },
    () => world.status(),
  );

  app.post(
    "/api/admin/world",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: z.instanceof(Buffer),
        response: { 200: worldStatusSchema, 422: worldRefusalSchema },
      },
    },
    async (request, reply) => {
      try {
        await world.importPackage(request.body, actor(request));
        return await reply.send(world.status());
      } catch (error) {
        if (error instanceof WorldRefused) {
          return reply.status(422).send({
            error: {
              code: "world_refused",
              message: "the package was refused; the active world is unchanged",
            },
            findings: error.findings,
          });
        }
        throw error;
      }
    },
  );

  // The switch for guests (MAP-19): off hides the world from guests, and the active package stays.
  app.put(
    "/api/admin/world/guest-access",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: worldGuestAccessRequestSchema,
        response: { 200: worldStatusSchema },
      },
    },
    (request) => {
      world.setGuestAccess(request.body.enabled, actor(request));
      return world.status();
    },
  );

  // The welcome dialogue that opens once on the first entry (GAME-17); null picks none.
  app.put(
    "/api/admin/world/welcome-dialogue",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: worldWelcomeRequestSchema,
        response: { 200: worldStatusSchema, 422: worldRefusalSchema.pick({ error: true }) },
      },
    },
    async (request, reply) => {
      try {
        world.setWelcomeDialogue(request.body.dialogue, actor(request));
      } catch (error) {
        if (error instanceof WorldObjectError) {
          return reply.status(422).send({ error: { code: error.code, message: error.message } });
        }
        throw error;
      }
      return await reply.send(world.status());
    },
  );

  app.post(
    "/api/admin/world/rollback",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: noBody,
        response: { 200: worldStatusSchema, 409: worldRefusalSchema.pick({ error: true }) },
      },
    },
    async (request, reply) => {
      try {
        await world.rollback(actor(request));
      } catch (error) {
        if (error instanceof NoPreviousWorld) {
          return reply.status(409).send({
            error: {
              code: "no_previous_world",
              message: "there is no previous world to return to",
            },
          });
        }
        throw error;
      }
      return reply.send(world.status());
    },
  );

  // The clickable objects and portals of every map with their actions, and the assignment of an action to a
  // clickable object (MAP-15). An assignment is live at once; null returns the object to its preset.
  app.get(
    "/api/admin/world/objects",
    { ...admin, schema: { querystring: noQuery, response: { 200: worldObjectsSchema } } },
    () => world.objects(),
  );

  app.put(
    "/api/admin/world/objects/:map/:object",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: z.strictObject({ map: z.string().max(60), object: z.string().max(60) }),
        body: worldActionRequestSchema,
        response: {
          200: worldObjectsSchema,
          404: worldRefusalSchema.pick({ error: true }),
          422: worldRefusalSchema.pick({ error: true }),
        },
      },
    },
    async (request, reply) => {
      try {
        world.setAction(
          request.params.map,
          request.params.object,
          request.body.action,
          actor(request),
        );
      } catch (error) {
        if (error instanceof WorldObjectError) {
          const status = error.code === "target_not_found" ? 422 : 404;
          return reply.status(status).send({ error: { code: error.code, message: error.message } });
        }
        throw error;
      }
      return await reply.send(world.objects());
    },
  );

  // Whether a clickable object, an NPC or a portal shows its edge indicator and label in the game; live at once.
  app.put(
    "/api/admin/world/objects/:map/:object/indicator",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: z.strictObject({ map: z.string().max(60), object: z.string().max(60) }),
        body: worldIndicatorRequestSchema,
        response: { 200: worldObjectsSchema, 404: worldRefusalSchema.pick({ error: true }) },
      },
    },
    async (request, reply) => {
      try {
        world.setIndicator(
          request.params.map,
          request.params.object,
          request.body.showIndicator,
          actor(request),
        );
      } catch (error) {
        if (error instanceof WorldObjectError) {
          return reply.status(404).send({ error: { code: error.code, message: error.message } });
        }
        throw error;
      }
      return await reply.send(world.objects());
    },
  );

  // What a player's browser loads: the active world, or null while none is imported (MAP-05).
  app.get(
    "/api/world",
    {
      preHandler: worldGuestAccess(world),
      schema: { querystring: noQuery, response: { 200: publicWorldSchema.nullable() } },
    },
    (request) => world.publicWorld(signedIn(request).user.id),
  );

  // The guest's discovery log: quests and sets with progress (GAME-59).
  app.get(
    "/api/world/discoveries",
    {
      preHandler: worldGuestAccess(world),
      schema: { querystring: noQuery, response: { 200: discoveriesSchema } },
    },
    (request) => world.discoveries(signedIn(request).user.id),
  );

  // The guest closed the log: what changed until `upTo`, the newest change they saw, is read (GAME-58).
  app.put(
    "/api/world/discoveries/read",
    {
      preHandler: worldGuestAccess(world),
      schema: { querystring: noQuery, body: discoveriesReadRequestSchema },
    },
    async (request, reply) => {
      world.markDiscoveriesRead(signedIn(request).user.id, new Date(request.body.upTo));
      return reply.status(204).send();
    },
  );

  // The guests' finds per set, and the reset of a guest's finds of one set (MAP-26, audited).
  app.get(
    "/api/admin/world/collectibles",
    {
      ...admin,
      schema: { querystring: noQuery, response: { 200: worldCollectiblesAdminSchema } },
    },
    () => world.adminCollectibles(),
  );

  app.delete(
    "/api/admin/world/collectibles/:user/:set",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: z.strictObject({
          user: z.coerce.number().int().positive(),
          set: z.string().max(60),
        }),
        body: noBody,
        response: {
          200: worldCollectiblesAdminSchema,
          404: worldRefusalSchema.pick({ error: true }),
        },
      },
    },
    async (request, reply) => {
      try {
        world.resetCollectibles(request.params.user, request.params.set, actor(request));
      } catch (error) {
        if (error instanceof WorldObjectError) {
          return reply.status(404).send({ error: { code: error.code, message: error.message } });
        }
        throw error;
      }
      return await reply.send(world.adminCollectibles());
    },
  );

  // The title, the hint and the switch of a collectible set (MAP-40, MAP-41, MAP-42, audited).
  app.put(
    "/api/admin/world/collectible-sets/:set",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: z.strictObject({ set: z.string().min(1).max(60) }),
        body: collectibleSetSettingsRequestSchema,
        response: {
          200: worldCollectiblesAdminSchema,
          404: worldRefusalSchema.pick({ error: true }),
        },
      },
    },
    async (request, reply) => {
      try {
        world.setCollectibleSettings(request.params.set, request.body, actor(request));
      } catch (error) {
        if (error instanceof WorldObjectError) {
          return reply.status(404).send({ error: { code: error.code, message: error.message } });
        }
        throw error;
      }
      return await reply.send(world.adminCollectibles());
    },
  );

  // The guest picked up a collectible (GAME-47). Repeating it is harmless: the first find stays.
  app.post(
    "/api/world/collectibles/:map/:object",
    {
      preHandler: worldGuestAccess(world),
      schema: {
        querystring: noQuery,
        params: z.strictObject({ map: z.string().max(60), object: z.string().max(60) }),
        body: noBody,
        response: {
          200: collectResponseSchema,
          404: worldRefusalSchema.pick({ error: true }),
        },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          world.collect(signedIn(request).user.id, request.params.map, request.params.object),
        );
      } catch (error) {
        if (error instanceof WorldObjectError) {
          return reply.status(404).send({ error: { code: error.code, message: error.message } });
        }
        throw error;
      }
    },
  );

  // The guest opened an NPC's dialogue (QST-03). Repeating it is harmless: the first talk stays, the last follows.
  app.post(
    "/api/world/npcs/:map/:name/talk",
    {
      preHandler: worldGuestAccess(world),
      schema: {
        querystring: noQuery,
        params: z.strictObject({ map: z.string().max(60), name: z.string().max(60) }),
        body: noBody,
        response: {
          200: talkResponseSchema,
          404: worldRefusalSchema.pick({ error: true }),
        },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          world.talk(signedIn(request).user.id, request.params.map, request.params.name),
        );
      } catch (error) {
        if (error instanceof WorldObjectError) {
          return reply.status(404).send({ error: { code: error.code, message: error.message } });
        }
        throw error;
      }
    },
  );

  // The achievements of the event for the signed-in user (ACH-01): only their own, none without a world, and closed
  // while guest access to the world is off (MAP-19).
  app.get(
    "/api/achievements",
    {
      preHandler: worldGuestAccess(world),
      schema: { querystring: noQuery, response: { 200: achievementsResponseSchema } },
    },
    (request) => ({ achievements: world.achievements(signedIn(request).user.id) }),
  );

  // The picture of an achievement; the version in the address lets the browser keep it (and a new one is a new address).
  app.get(
    "/api/achievements/:id/icon",
    {
      preHandler: worldGuestAccess(world),
      schema: {
        querystring: z.strictObject({ v: z.string().max(20).optional() }),
        params: z.strictObject({ id: z.string().max(80) }),
      },
    },
    async (request, reply) => {
      const icon = world.achievementIcon(request.params.id);
      if (icon === undefined) {
        return await reply.status(404).send({ error: { code: "no_icon", message: "no picture" } });
      }
      return await reply
        .header("content-type", icon.mime)
        .header("x-content-type-options", "nosniff")
        .header("cache-control", "private, max-age=31536000, immutable")
        .send(icon.bytes);
    },
  );

  // The files of a world: maps, tileset images, and the figures' metadata and frames, by the import id (the
  // version). A world changes its import id with every import, so the files are cached for a year (MAP-10).
  const fileParams = z.object({ importId: z.string(), "*": z.string() });
  app.get<{ Params: { importId: string; "*": string } }>(
    "/api/world/:importId/*",
    { preHandler: worldGuestAccess(world), schema: { params: fileParams, querystring: noQuery } },
    async (request, reply) => {
      const { importId } = request.params;
      const path = request.params["*"];
      let bytes = world.file(importId, path);
      // A world whose atlases failed to build at the start gets them on the request for their index (story 6.2n).
      if (
        bytes === undefined &&
        path === WORLD_ATLAS_INDEX &&
        (await world.repairAtlases(importId))
      ) {
        bytes = world.file(importId, path);
      }
      if (bytes === undefined) return reply.status(404).send();
      const extension = path.split(".").pop() ?? "";
      return reply
        .type(CONTENT_TYPES[extension] ?? "application/octet-stream")
        .header("cache-control", "public, max-age=31536000, immutable")
        .header("X-Content-Type-Options", "nosniff")
        .send(bytes);
    },
  );

  return Promise.resolve();
};

export const worldRoutes = fp(worldPlugin, { name: "world" });
