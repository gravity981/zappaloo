// The minigames of the event (sw-architecture.md 4.7, MG-11, MG-17, MG-18, MG-21): the admin imports packages,
// switches games on and off, removes them and resets a person's results (MG-26); the files of an imported game are
// served without sign-in. The guests' calls behind the SDK and the leaderboards (4.4, 4.6) live here too.
import fp from "fastify-plugin";
import { z } from "zod";
import {
  MINIGAME_LIMITS,
  minigameActiveRequestSchema,
  minigameImportResultSchema,
  minigameAttemptSchema,
  minigameFinishResponseSchema,
  minigameLeaderboardQuerySchema,
  minigameLeaderboardResponseSchema,
  minigamePlayListSchema,
  minigameRankingsSchema,
  worldLeaderboardSchema,
  minigameProgressRequestSchema,
  minigameProgressSavedSchema,
  minigameResultRequestSchema,
  minigameSessionSchema,
  minigameStartRequestSchema,
  minigameRefusalSchema,
  minigamesStatusSchema,
} from "@zappaloo/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { byteRange, minigameFileHeaders } from "../minigame/headers.ts";
import { MinigameApiError } from "../minigame/attempts.ts";
import type { MinigameAttempts } from "../minigame/attempts.ts";
import { MinigameNotFound, MinigameRefused } from "../minigame/service.ts";
import type { MinigameService } from "../minigame/service.ts";
import type { EventService } from "../event/service.ts";
import type { WorldLeaderboardService } from "../world/leaderboard.ts";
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
  attempts: MinigameAttempts;
  event: EventService;
  world: WorldService;
  worldLeaderboard: WorldLeaderboardService;
}

const minigamePlugin: FastifyPluginAsyncZod<MinigameOptions> = (
  app,
  { minigames, attempts, event, world, worldLeaderboard },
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

  // The page "Minispiele" (4.6, MG-09, MG-13, WEB-05): the active games with their leaderboards and the
  // guest's own results, with the checks of the play (ACS-07).
  app.get(
    "/api/minigames/rankings",
    {
      preHandler: [requireUser, worldGuestAccess(world), requireFeature(event, "minigames")],
      schema: { querystring: noQuery, response: { 200: minigameRankingsSchema } },
    },
    (request) => {
      const { user } = signedIn(request);
      return {
        games: minigames
          .playable()
          .map((game) => ({ ...game, ...attempts.ranking(user, game.id) })),
      };
    },
  );

  // The leaderboard of the game world, the first entry of the page (GAME-61): the same guard as the rankings.
  app.get(
    "/api/world/leaderboard",
    {
      preHandler: [requireUser, worldGuestAccess(world), requireFeature(event, "minigames")],
      schema: { querystring: noQuery, response: { 200: worldLeaderboardSchema } },
    },
    (request) => worldLeaderboard.leaderboard(signedIn(request).user.id),
  );

  // The attempts API behind the SDK host (MG-03, MG-06 – MG-08). Every call checks the same: signed in, guest access
  // to the world, the feature on (ACS-07); the game must exist and be active, which the service answers as 404.
  const play = {
    preHandler: [requireUser, worldGuestAccess(world), requireFeature(event, "minigames")],
  };
  const guestParams = z.strictObject({ id: z.string().max(40) });
  const refusal = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
  const STATUS = {
    invalid: 422,
    implausible: 422,
    locked: 403,
    unavailable: 404,
    not_started: 409,
  } as const;
  /** The answer to a refusal of the service, with the SDK's code, which the host hands on to the game. */
  const refused = (error: unknown) => {
    if (!(error instanceof MinigameApiError)) throw error;
    return {
      status: STATUS[error.code],
      body: { error: { code: error.code, message: error.message } },
    };
  };
  const refusals = { 403: refusal, 404: refusal, 409: refusal, 422: refusal };

  app.get(
    "/api/minigames/:id/session",
    {
      ...play,
      schema: {
        querystring: noQuery,
        params: guestParams,
        response: { 200: minigameSessionSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(attempts.session(signedIn(request).user, request.params.id));
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  app.post(
    "/api/minigames/:id/attempts",
    {
      ...play,
      schema: {
        querystring: noQuery,
        params: guestParams,
        body: minigameStartRequestSchema,
        response: { 200: minigameAttemptSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          attempts.start(signedIn(request).user, request.params.id, {
            variant: request.body.variant,
            resume: request.body.resume === true,
          }),
        );
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  app.post(
    "/api/minigames/:id/attempts/:attemptId/result",
    {
      ...play,
      schema: {
        querystring: noQuery,
        params: z.strictObject({ id: z.string().max(40), attemptId: z.string().max(60) }),
        body: minigameResultRequestSchema,
        response: { 200: minigameFinishResponseSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          attempts.finish(
            signedIn(request).user,
            request.params.id,
            request.params.attemptId,
            request.body,
          ),
        );
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  // The SDK's getLeaderboard (4.6, MG-10): the top entries of a variant and the guest's own rank and best.
  app.get(
    "/api/minigames/:id/leaderboard",
    {
      ...play,
      schema: {
        querystring: minigameLeaderboardQuerySchema,
        params: guestParams,
        response: { 200: minigameLeaderboardResponseSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send({
          leaderboard: attempts.leaderboard(
            signedIn(request).user,
            request.params.id,
            request.query,
          ),
        });
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  // The guest's saved progress of the game (4.5, MG-23): one value, replaced by every save.
  app.put(
    "/api/minigames/:id/progress",
    {
      ...play,
      schema: {
        querystring: noQuery,
        params: guestParams,
        body: minigameProgressRequestSchema,
        response: { 200: minigameProgressSavedSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          attempts.saveProgress(signedIn(request).user, request.params.id, request.body.data),
        );
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  // The admin's test play (MG-22): the same calls for any imported game, also an inactive one, in the mode `test`;
  // nothing is stored. The feature switch turns it off like the play (CFG-03).
  const testing = { preHandler: [requireRole("admin"), requireFeature(event, "minigames")] };
  const testParams = z.strictObject({ id: z.string().max(40) });

  app.get(
    "/api/admin/minigames/:id/test/session",
    {
      ...testing,
      schema: {
        querystring: noQuery,
        params: testParams,
        response: { 200: minigameSessionSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(attempts.testSession(signedIn(request).user, request.params.id));
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  app.post(
    "/api/admin/minigames/:id/test/attempts",
    {
      ...testing,
      schema: {
        querystring: noQuery,
        params: testParams,
        body: minigameStartRequestSchema,
        response: { 200: minigameAttemptSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          attempts.testStart(signedIn(request).user, request.params.id, {
            variant: request.body.variant,
          }),
        );
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  app.post(
    "/api/admin/minigames/:id/test/attempts/:attemptId/result",
    {
      ...testing,
      schema: {
        querystring: noQuery,
        params: z.strictObject({ id: z.string().max(40), attemptId: z.string().max(80) }),
        body: minigameResultRequestSchema,
        response: { 200: minigameFinishResponseSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          attempts.testFinish(
            signedIn(request).user,
            request.params.id,
            request.params.attemptId,
            request.body,
          ),
        );
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  app.put(
    "/api/admin/minigames/:id/test/progress",
    {
      ...testing,
      schema: {
        querystring: noQuery,
        params: testParams,
        body: minigameProgressRequestSchema,
        response: { 200: minigameProgressSavedSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(attempts.testSaveProgress(request.params.id, request.body.data));
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
  );

  // The test play's getLeaderboard: the event's real leaderboard, read only (4.3, decided 2026-12-11).
  app.get(
    "/api/admin/minigames/:id/test/leaderboard",
    {
      ...testing,
      schema: {
        querystring: minigameLeaderboardQuerySchema,
        params: testParams,
        response: { 200: minigameLeaderboardResponseSchema, ...refusals },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send({
          leaderboard: attempts.testLeaderboard(request.params.id, request.query),
        });
      } catch (error) {
        const { status, body } = refused(error);
        return reply.status(status).send(body);
      }
    },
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

  // Resets one person's results in a game (MG-26): their attempts and saved progress of it.
  app.delete(
    "/api/admin/minigames/:id/people/:userId",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: z.strictObject({ id: z.string().max(40), userId: z.coerce.number().int() }),
        body: noBody,
        response: { 200: minigamesStatusSchema, 404: notFound },
      },
    },
    async (request, reply) => {
      try {
        attempts.reset(request.params.id, request.params.userId, actor(request));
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
