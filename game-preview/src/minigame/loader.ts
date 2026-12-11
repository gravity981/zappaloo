// The minigame side of the preview server's API (see src/server/vite-plugin.ts): upload a package, start or stop
// watching a local one, read the status, and the address of a game's files for the sandboxed frame.
import { minigameManifestSchema } from "@zappaloo/shared";
import { z } from "zod";

const API = "/__game-preview/api";

export const minigameFindingSchema = z.strictObject({
  file: z.string(),
  code: z.string(),
  severity: z.enum(["error", "warning"]),
  detail: z.string(),
});
export type MinigameFindingDto = z.infer<typeof minigameFindingSchema>;

export const minigameSnapshotSchema = z.strictObject({
  token: z.uuid(),
  manifest: minigameManifestSchema,
  findings: z.array(minigameFindingSchema),
});
export type MinigameSnapshot = z.infer<typeof minigameSnapshotSchema>;

export const minigameStatusSchema = z.strictObject({
  active: z.boolean(),
  loading: z.boolean(),
  revision: z.number().int().nonnegative(),
  archivePath: z.string().optional(),
  snapshot: minigameSnapshotSchema.optional(),
  error: z
    .strictObject({ message: z.string(), findings: z.array(minigameFindingSchema) })
    .optional(),
});
export type MinigameStatus = z.infer<typeof minigameStatusSchema>;

/** A package the validator refused, or a request that failed: the findings are all of the validator's. */
export class MinigameLoadError extends Error {
  readonly findings: MinigameFindingDto[];

  constructor(message: string, findings: MinigameFindingDto[] = []) {
    super(message);
    this.name = "MinigameLoadError";
    this.findings = findings;
  }
}

/** The address of a file of a package in the preview server; the frame loads the entrypoint from here. */
export function minigameFileUrl(token: string, path: string): string {
  return `${API}/minigame-files/${token}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** Uploads a package; the server validates it with the platform's validator. */
export async function uploadMinigame(file: File): Promise<MinigameSnapshot> {
  const response = await fetch(`${API}/minigames`, {
    method: "POST",
    headers: { "Content-Type": "application/gzip" },
    body: file,
  });
  const payload: unknown = await response.json();
  if (response.status === 201) return minigameSnapshotSchema.parse(payload);
  const failure = z
    .object({ error: z.string().optional(), findings: z.array(minigameFindingSchema).optional() })
    .parse(payload);
  throw new MinigameLoadError(
    failure.error ?? "The minigame package does not pass validation.",
    failure.findings ?? [],
  );
}

async function post(path: string, body?: unknown): Promise<MinigameStatus> {
  const response = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    throw new MinigameLoadError(z.object({ error: z.string() }).parse(payload).error);
  }
  return minigameStatusSchema.parse(payload);
}

export const startMinigameWatch = (archivePath: string): Promise<MinigameStatus> =>
  post("minigame-local/start", { archivePath });
export const stopMinigameWatch = (): Promise<MinigameStatus> => post("minigame-local/stop");

export async function minigameWatchStatus(): Promise<MinigameStatus> {
  const response = await fetch(`${API}/minigame-local/status`);
  if (!response.ok) throw new MinigameLoadError("The preview server could not report the status");
  return minigameStatusSchema.parse(await response.json());
}
