// The declarative descriptions of the package formats (sw-architecture.md 14.4, 19.7), by package and
// format version. A new format version gets its own definition. The older ones are removed once the platform
// stops reading them (19.7): the world package's version 2 went with v4.0.0 (epic 6.3).
import type { PackageDefinition } from "./definition.ts";
import { themeV2 } from "./theme-v2.ts";
import { worldV4 } from "./world-v4.ts";

export * from "./codes.ts";
export type * from "./definition.ts";
export { themeV2, worldV4 };

/** Every definition: the package, then its format version. */
export const PACKAGE_DEFINITIONS = {
  theme: { 2: themeV2 },
  world: { 4: worldV4 },
} as const;

/** Every definition as a list, for the checks that apply to all of them. */
export const ALL_DEFINITIONS: readonly PackageDefinition<string>[] = [
  ...Object.values(PACKAGE_DEFINITIONS.theme),
  ...Object.values(PACKAGE_DEFINITIONS.world),
];
