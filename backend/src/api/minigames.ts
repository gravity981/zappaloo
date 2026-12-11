// The minigames of the event (sw-architecture.md 4.7, MG-11, MG-17, MG-18, MG-21): the admin imports packages,
// switches games on and off and removes them; the files of an imported game are served without sign-in.
import fp from "fastify-plugin";
import { z } from "zod";
import {
  MINIGAME_LIMITS,
  minigameActiveRequestSchema,
  minigameImportResultSchema,
  minigamePlayListSchema,
  minigameRefusalSchema,
  minigamesStatusSchema,
} from "@zappaloo/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { byteRange, minigameFileHeaders } from "../minigame/headers.ts";
import { MinigameNotFound, MinigameRefused } from "../minigame/service.ts";
import type { MinigameService } from "../minigame/service.ts";
import type { EventService } from "../event/service.ts";
import type { WorldService } from "../world/service.ts";
import { requireRole, requireUser, signedIn } from "./auth.ts";
import { requireFeature } from "./event.ts";
import { worldGuestAccess } from "./world-access.ts";

const noQuery = z.strictObject({});
const noBody = z.null().optional();
const gameParams = z.strictObject({ id: z.string().max(40) });
const notFound = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

interface MinigameOptions {
  minigames: MinigameService;
  event: EventService;
  world: WorldService;
}

const minigamePlugin: FastifyPluginAsyncZod<MinigameOptions> = (
  app,
  { minigames, event, world },
) => {
  const admin = { preHandler: requireRole("admin") };
  const actor = (request: Parameters<typeof signedIn>[0]) =>
    `user:${String(signedIn(request).user.id)}`;
  const missing = (id: string) => ({
    error: { code: "minigame_not_found", message: `the minigame ${id} is not imported` },
  });

  // A package is sent as its own bytes; a larger body is answered with 413 before it is read (MG-15).
  app.addContentTypeParser(
    "application/vnd.zappaloo.minigame",
    { parseAs: "buffer", bodyLimit: MINIGAME_LIMITS.archiveBytes },
    (_request, body, done) => {
      done(null, body);
    },
  );

  // The active games a guest can start (MG-24, ACS-07): signed in, with guest access to the world, the feature on.
  app.get(
    "/api/minigames",
    {
      preHandler: [requireUser, worldGuestAccess(world), requireFeature(event, "minigames")],
      schema: { querystring: noQuery, response: { 200: minigamePlayListSchema } },
    },
    () => ({ games: minigames.playable() }),
  );

  app.get(
    "/api/admin/minigames",
    { ...admin, schema: { querystring: noQuery, response: { 200: minigamesStatusSchema } } },
    () => ({ games: minigames.list() }),
  );

  app.post(
    "/api/admin/minigames",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        body: z.instanceof(Buffer),
        response: { 200: minigameImportResultSchema, 422: minigameRefusalSchema },
      },
    },
    async (request, reply) => {
      try {
        const result = await minigames.importPackage(request.body, actor(request));
        return await reply.send({ ...result, games: minigames.list() });
      } catch (error) {
        if (error instanceof MinigameRefused) {
          return reply.status(422).send({
            error: {
              code: "minigame_refused",
              message: "the package was refused; the imported games are unchanged",
            },
            findings: error.findings,
          });
        }
        throw error;
      }
    },
  );

  app.put(
    "/api/admin/minigames/:id/active",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: gameParams,
        body: minigameActiveRequestSchema,
        response: { 200: minigamesStatusSchema, 404: notFound },
      },
    },
    async (request, reply) => {
      try {
        minigames.setActive(request.params.id, request.body.active, actor(request));
      } catch (error) {
        if (error instanceof MinigameNotFound) {
          return reply.status(404).send(missing(request.params.id));
        }
        throw error;
      }
      return await reply.send({ games: minigames.list() });
    },
  );

  app.delete(
    "/api/admin/minigames/:id",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: gameParams,
        body: noBody,
        response: { 200: minigamesStatusSchema, 404: notFound },
      },
    },
    async (request, reply) => {
      try {
        await minigames.remove(request.params.id, actor(request));
      } catch (error) {
        if (error instanceof MinigameNotFound) {
          return reply.status(404).send(missing(request.params.id));
        }
        throw error;
      }
      return await reply.send({ games: minigames.list() });
    },
  );

  // The files of an imported game (MG-18). They sit outside /api and need no sign-in, like the theme's fonts: they
  // hold nothing private, and a frame without an origin could not send a cookie anyway. Only the current import
  // answers, and only a file inside its folder.
  app.get(
    "/minigames/:id/:importId/*",
    {
      schema: {
        params: z.strictObject({
          id: z.string().max(40),
          importId: z.string().max(60),
          "*": z.string().max(300),
        }),
        querystring: z.looseObject({}),
      },
    },
    async (request, reply) => {
      const { id, importId, "*": path } = request.params;
      const bytes = await minigames.file(id, importId, path);
      if (bytes === undefined) return reply.status(404).send();
      const headers = minigameFileHeaders(
        `${request.protocol}://${request.host}`,
        id,
        importId,
        path,
      );
      // iOS asks for sounds in ranges.
      const range =
        request.headers.range === undefined
          ? undefined
          : byteRange(request.headers.range, bytes.length);
      if (request.headers.range !== undefined && range === undefined) {
        return reply
          .status(416)
          .headers({ ...headers, "content-range": `bytes */${String(bytes.length)}` })
          .send();
      }
      if (range !== undefined) {
        return await reply
          .status(206)
          .headers({
            ...headers,
            "content-range": `bytes ${String(range.start)}-${String(range.end)}/${String(bytes.length)}`,
          })
          .send(bytes.subarray(range.start, range.end + 1));
      }
      return await reply.headers(headers).send(bytes);
    },
  );

  return Promise.resolve();
};

export const minigameRoutes = fp(minigamePlugin, { name: "minigames" });
