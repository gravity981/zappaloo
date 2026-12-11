// The SDK document `minigame-sdk-v1.md` and the types `zappaloo-minigame-sdk.v1.d.ts` (sw-architecture.md 4.3
// and 4.8, MG-16): generated from the code, so they cannot disagree with it. The types are the file
// shared/src/minigame-sdk/types.ts, which the client is compiled against; the document takes its numbers
// (limits, timeouts, error codes) from the constants the host and the SDK use.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  MINIGAME_LIMITS,
  MINIGAME_SDK_VERSION,
  minigameSdkPath,
} from "../../shared/src/minigame.ts";
import {
  MINIGAME_CHANNEL,
  MINIGAME_CLOSING_MAX_MS,
  MINIGAME_CLOSING_WINDOW_MS,
  MINIGAME_ERROR_CODES,
  MINIGAME_HOST_TIMEOUT_MS,
  MINIGAME_PROTOCOL,
  MINIGAME_RETRY_DELAYS_MS,
} from "../../shared/src/minigame-sdk/protocol.ts";
import type { ZappalooErrorCode } from "../../shared/src/minigame-sdk/types.ts";

const TYPES_SOURCE = fileURLToPath(
  new URL("../../shared/src/minigame-sdk/types.ts", import.meta.url),
);

export const SDK_TYPES_FILE = `zappaloo-minigame-sdk.v${String(MINIGAME_SDK_VERSION)}.d.ts`;
export const SDK_DOCUMENT_FILE = `minigame-sdk-v${String(MINIGAME_SDK_VERSION)}.md`;

/** The declarations of the SDK as a `.d.ts` file: the type source without `export`, plus the global `zappaloo`. */
export function sdkTypes(): string {
  const declarations = readFileSync(TYPES_SOURCE, "utf8")
    // The first comment of the source explains the generator; the file gets its own header.
    .replace(/^(\/\/.*\n)+\n/, "")
    .replace(/^export /gm, "");
  return `// Types of the Zappaloo platform SDK, version ${String(MINIGAME_SDK_VERSION)}, generated from the platform's code.
// Include this file in your game's TypeScript project; \`zappaloo\` is the global the SDK script defines.

${declarations}
declare const zappaloo: ZappalooSdk;

interface Window {
  zappaloo: ZappalooSdk;
}
`;
}

const ERROR_MEANINGS: Record<ZappalooErrorCode, string> = {
  no_host:
    "No platform answered within 10 seconds of the first call. The game runs outside the platform, or the platform is not ready.",
  offline:
    "The platform could not reach the server, even after the retries. The game may try again; `finish` is safe to repeat.",
  not_started:
    "`finish` without an open attempt: `start()` first, and `finish` only once per attempt.",
  invalid:
    "The call does not match the manifest or the limits: a variant that is missing, unknown or not declared, a score of the wrong kind, data or progress that is too large or not JSON.",
  implausible:
    "The result is outside the plausibility bounds of the manifest (score or duration). The attempt is closed without a result.",
  locked:
    "The variant is not unlocked for the guest: a variant it `requires` is not completed yet.",
  unavailable: "The game was switched off or removed meanwhile.",
  internal: "The platform failed. Try again later.",
};

const seconds = (milliseconds: number): string => String(milliseconds / 1000);

/** The Markdown document of the SDK (version 1). */
export function sdkDocument(): string {
  const limits = MINIGAME_LIMITS;
  const path = minigameSdkPath(MINIGAME_SDK_VERSION);
  const errors = MINIGAME_ERROR_CODES.map(
    (code) => `| \`${code}\` | ${ERROR_MEANINGS[code]} |`,
  ).join("\n");
  const retries = MINIGAME_RETRY_DELAYS_MS.map(seconds).join(" s, ");
  return `# Zappaloo minigame SDK, version ${String(MINIGAME_SDK_VERSION)}

This document is generated from the platform's code (sw-architecture.md, section 4.3) and attached to every release with the types \`${SDK_TYPES_FILE}\`, the format document \`minigame-v1.md\` and the JSON Schema of the manifest. The SDK has a major version, the manifest's \`sdkVersion\`; a change that breaks games raises it, and the platform keeps serving an older major version as long as it reads packages that name it.

## Loading

The platform supplies the SDK; a game does not bundle a copy. The game's entrypoint loads it with a fixed address:

\`\`\`html
<script src="${path}"></script>
\`\`\`

The script defines \`window.zappaloo\`. The platform and the game preview serve it at the same address, so one package runs unchanged in both. A game without an origin of its own can load it because the address is the platform's own.

## Using it

\`\`\`javascript
const session = await zappaloo.init();            // once, when the game has loaded
const variant = session.stats[0].variant;         // "" when the manifest has no variants
await zappaloo.start({ variant });                // an attempt; with { resume: true } the open one
// … play …
const result = await zappaloo.finish({ completed: true, score: 41230 });
if (result.newBest) { /* show it */ }
\`\`\`

Every method returns a promise that rejects with an error whose \`code\` is one of the codes below (\`exit\` and \`on\` do not return one).

| Method | What it does |
|---|---|
| \`init()\` | Returns the session: the mode, the player's display name, the game's id and version, the guest's statistics per variant, the saved progress and the capabilities. Nothing else about the guest is passed: no user or event id, no email, no figure. |
| \`start({ variant?, resume? })\` | Asks the server for an attempt and returns its id. A game with variants names one (\`invalid\` otherwise), a game without none. Without \`resume\` an attempt that was started and not finished is closed as abandoned (counted as played, without a result), so a game restarts without leaving by calling \`start()\` again. With \`resume: true\` the open attempt of the variant is continued (\`resumed: true\`), or a new one is started when there is none; the duration the server measures runs from the first start. A locked variant is refused with \`locked\`. |
| \`finish({ completed, score?, data? })\` | Ends the attempt the last \`start()\` gave with one result: \`completed\` (the objective was reached), \`score\` as the manifest's \`scoring\` declares (left out for the type \`completion\`, which must be completed) and \`data\`, game-specific JSON of at most ${String(limits.resultDataBytes)} bytes. Completion and score are one call, so one is never stored without the other. The server measures the duration itself. Answers the personal best, whether this was a new one and whether the variant is completed. A second \`finish\` for the same attempt answers \`not_started\`. |
| \`saveProgress(data)\` | Replaces the guest's saved progress of this game (one value per game, at most ${String(limits.progressBytes)} bytes of JSON). \`null\` is a valid value and means "nothing saved": a game that starts over saves \`null\`, and \`init()\` then returns \`progress.data\` \`null\`. Answers \`{ saved: false }\` while the capability \`progress\` is off. |
| \`getLeaderboard({ variant?, limit? })\` | The leaderboard of a variant (default 10 entries, at most 50), with the guest's own rank. Answers \`null\` while the capability \`leaderboard\` is off and for a game whose ranking is \`none\`. |
| \`exit()\` | Asks the platform to close the game. |
| \`on(event, listener)\` | \`pause\` when the app is hidden (another app, the lock screen) and \`resume\` when it is back: save the progress on \`pause\`, because iOS may end a hidden tab without warning. \`closing\` shortly before the frame is removed. |

## Modes and capabilities

- **Mode.** \`play\`: a guest plays and everything is stored. \`test\`: the admin's test play, the same calls but nothing is stored; \`getLeaderboard\` answers the event's real leaderboard there, with no entry marked as the player's and \`me\` \`null\`. \`preview\`: the game preview's mock host. A game behaves the same in all three.
- **Capabilities.** \`capabilities.progress\` and \`capabilities.leaderboard\` say whether the platform keeps progress and shows leaderboards. While one is \`false\`, \`saveProgress\` answers \`{ saved: false }\`, \`getLeaderboard\` answers \`null\` and \`progress\` is \`null\`. A game must work without them (the puzzle starts a fresh picture, the jump & run starts at its first stage); the game preview switches them on and off to test both.
- **Unlocking.** \`stats[].unlocked\` is false for a variant whose \`requires\` the guest has not completed; build the level menu from it. \`start()\` of a locked variant is refused with \`locked\`. In the modes \`test\` and \`preview\` every variant is open.

## Errors and retries

| \`code\` | Meaning |
|---|---|
${errors}

The host retries a request that failed for the network three times, after ${retries} s, before it answers \`offline\`. \`finish\` is idempotent per attempt: after \`offline\` the attempt is still open and the game may call \`finish\` again with the same result. \`init\` rejects with \`no_host\` when no platform answers within ${seconds(MINIGAME_HOST_TIMEOUT_MS)} s.

## Closing

The platform has no close button of its own: the game offers one and calls \`exit()\`. Only when the SDK has not greeted the platform within ${seconds(MINIGAME_HOST_TIMEOUT_MS)} seconds (the game did not load) does the platform show a way back. When the game calls \`exit()\`, the platform sends it \`closing\` and waits until the game's SDK calls of the next ${seconds(MINIGAME_CLOSING_WINDOW_MS)} seconds have been answered (for example a last \`saveProgress\`), at most ${seconds(MINIGAME_CLOSING_MAX_MS)} seconds, and then removes the frame. An attempt that is open stays open and can be resumed later.

## The sandbox

The game runs in an \`iframe\` with \`sandbox="allow-scripts"\` and no \`allow-same-origin\`: it has no origin of its own, so no cookies, no \`localStorage\`, \`sessionStorage\` or \`IndexedDB\` (they throw), no pop-ups, no navigation of the page, no \`alert\`, and no access to the platform's session, storage, API or page. The SDK is its only way to the platform. Its files are served at \`/minigames/<id>/<import id>/<path>\` and it may load only those and the SDK script; the platform answers its HTML files with a Content Security Policy that allows scripts, styles, pictures, sound, fonts, workers and requests only from the game's own folder, the SDK and \`blob:\` and \`data:\` URLs. The rules a game must follow are in the format document.

## The protocol

Games use the methods above, never these messages; they are described for the people who build a host or debug a game. Every message carries the protocol version (${String(MINIGAME_PROTOCOL)}).

1. **Greeting.** When the script loads, the SDK posts \`{ channel: "${MINIGAME_CHANNEL}", protocol: ${String(MINIGAME_PROTOCOL)}, type: "hello" }\` to its parent window; while a method call waits for the host, it repeats the greeting every 500 ms, for up to ${seconds(MINIGAME_HOST_TIMEOUT_MS)} seconds (then the call fails with \`no_host\`). The host accepts it only from its own frame.
2. **Welcome.** The host answers \`{ channel, protocol, type: "welcome" }\` and transfers one end of a \`MessageChannel\` with it. The SDK accepts only a welcome from its parent window; everything else goes over this port. Every greeting gets a port of its own: the SDK uses the newest one, and the host answers each request on the port it came on and keeps every port open, so a request is never lost when greetings and welcomes cross.
3. **Requests.** The SDK sends \`{ protocol, id, method, params }\` with a number \`id\` and \`method\` one of \`init\`, \`start\`, \`finish\`, \`saveProgress\`, \`getLeaderboard\`. The host answers \`{ protocol, id, ok: true, result }\` or \`{ protocol, id, ok: false, error: { code, message } }\`. The host checks every request, because the frame is untrusted, and answers \`invalid\` to one that does not match.
4. **Events.** The host sends \`{ protocol, event }\` with \`event\` one of \`pause\`, \`resume\`, \`closing\`.
5. **Notification.** \`exit()\` sends \`{ protocol, notify: "exit" }\`; there is no answer.

## Types

\`\`\`typescript
${sdkTypes().split("\n").slice(3).join("\n").trimEnd()}
\`\`\`
`;
}
