// A Vite plugin that gives an app the SDK script at `/minigame-sdk/<version>/sdk.js` (MG-19): the dev server
// answers it, and a build writes it into the output folder, where the backend serves it with the other files.
import type { Plugin } from "vite";
import { MINIGAME_SDK_VERSION, minigameSdkPath } from "../../shared/src/minigame.ts";
import { buildSdkScript } from "./build.ts";

export function minigameSdkPlugin(): Plugin {
  const path = minigameSdkPath(MINIGAME_SDK_VERSION);
  return {
    name: "zappaloo-minigame-sdk",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== path) {
          next();
          return;
        }
        buildSdkScript().then(
          (script) => {
            response.writeHead(200, {
              "Content-Type": "text/javascript; charset=utf-8",
              "Cache-Control": "no-store",
              "X-Content-Type-Options": "nosniff",
            });
            response.end(script);
          },
          (error: unknown) => {
            console.error("The SDK script could not be built", error);
            response.writeHead(500).end();
          },
        );
      });
    },
    async generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: path.slice(1),
        source: await buildSdkScript(),
      });
    },
  };
}
