// The portrait library (sw-architecture.md 6.2, 14.4; CNT-08, CNT-11): admins keep the portraits of the dialogues in
// Erlebniswelt › Porträts; a signed-in user with world access reads a picture by the portrait's id. A picture is sent as
// its own bytes with its image type as Content-Type, a body parser that the content routes register for the whole app
// (CNT-06); the name of a new portrait is a query parameter.
import fp from "fastify-plugin";
import { z } from "zod";
import {
  portraitCreateQuerySchema,
  portraitRenameSchema,
  portraitSchema,
  portraitUseSchema,
  portraitsResponseSchema,
} from "@zappaloo/shared";
import type { FastifyReply } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { PortraitError } from "../portrait/service.ts";
import type { PortraitService } from "../portrait/service.ts";
import type { WorldService } from "../world/service.ts";
import { requireRole, requireUser, signedIn } from "./auth.ts";
import { worldGuestAccess } from "./world-access.ts";

const noQuery = z.strictObject({});
const noBody = z.null().optional();
const errorBody = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
  /** For `portrait_in_use`: the dialogues that show the portrait. */
  used: z.array(portraitUseSchema).optional(),
});
const idParams = z.strictObject({ id: z.coerce.number().int().positive() });

const STATUS = {
  portrait_not_found: 404,
  portrait_in_use: 409,
  portrait_too_large: 413,
  portrait_type: 415,
  portrait_invalid: 422,
} as const;

interface PortraitOptions {
  portrait: PortraitService;
  world: WorldService;
}

const portraitPlugin: FastifyPluginAsyncZod<PortraitOptions> = (app, { portrait, world }) => {
  const admin = { preHandler: requireRole("admin") };
  const access = worldGuestAccess(world);
  const actor = (request: Parameters<typeof signedIn>[0]) =>
    `user:${String(signedIn(request).user.id)}`;
  const uploadErrors = { 404: errorBody, 413: errorBody, 415: errorBody, 422: errorBody };

  /** A refused change as the error body with its status; anything else is not ours to answer. */
  const fail = async (reply: FastifyReply, error: unknown) => {
    if (error instanceof PortraitError) {
      return await reply.status(STATUS[error.code] as 404).send({
        error: { code: error.code, message: error.message },
        ...(error.used.length > 0 ? { used: error.used } : {}),
      });
    }
    throw error;
  };

  app.get(
    "/api/admin/portraits",
    { ...admin, schema: { querystring: noQuery, response: { 200: portraitsResponseSchema } } },
    () => ({ portraits: portrait.list() }),
  );

  app.post(
    "/api/admin/portraits",
    {
      ...admin,
      schema: {
        querystring: portraitCreateQuerySchema,
        body: z.instanceof(Buffer),
        response: { 201: portraitSchema, ...uploadErrors },
      },
    },
    async (request, reply) => {
      try {
        return await reply
          .status(201)
          .send(await portrait.create(request.query.name, request.body, actor(request)));
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.put(
    "/api/admin/portraits/:id",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams,
        body: portraitRenameSchema,
        response: { 200: portraitSchema, 404: errorBody },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          portrait.rename(request.params.id, request.body.name, actor(request)),
        );
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.put(
    "/api/admin/portraits/:id/picture",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams,
        body: z.instanceof(Buffer),
        response: { 200: portraitSchema, ...uploadErrors },
      },
    },
    async (request, reply) => {
      try {
        return await reply.send(
          await portrait.replacePicture(request.params.id, request.body, actor(request)),
        );
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  app.delete(
    "/api/admin/portraits/:id",
    {
      ...admin,
      schema: {
        querystring: noQuery,
        params: idParams,
        body: noBody,
        response: { 204: z.null(), 404: errorBody, 409: errorBody },
      },
    },
    async (request, reply) => {
      try {
        portrait.delete(request.params.id, actor(request));
        return await reply.status(204).send(null);
      } catch (error) {
        return await fail(reply, error);
      }
    },
  );

  // The picture; the version in the address lets the browser keep it (and a new picture is a new address).
  app.get(
    "/api/portraits/:id/picture",
    {
      preHandler: [requireUser, access],
      schema: {
        querystring: z.strictObject({ v: z.string().max(20).optional() }),
        params: idParams,
      },
    },
    async (request, reply) => {
      const picture = portrait.picture(request.params.id);
      if (picture === undefined) {
        return await reply
          .status(404)
          .send({ error: { code: "no_portrait", message: "no portrait" } });
      }
      // Without a version the address names no picture version, so the browser asks again (no year-long cache).
      const cacheControl =
        request.query.v === undefined
          ? "private, no-cache"
          : "private, max-age=31536000, immutable";
      return await reply
        .header("content-type", picture.mime)
        .header("x-content-type-options", "nosniff")
        .header("cache-control", cacheControl)
        .send(picture.bytes);
    },
  );

  return Promise.resolve();
};

export const portraitRoutes = fp(portraitPlugin, { name: "portraits" });
