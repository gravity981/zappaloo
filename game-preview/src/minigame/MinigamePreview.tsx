// The minigame preview (MG-20, sw-architecture.md 4.8): runs a local or uploaded minigame package in the same
// sandboxed frame as the platform (`sandbox="allow-scripts"`, no origin) with the real SDK script and a mock host.
// It shows the validator's findings and every SDK call with its answer, and lets the developer set the player's
// name and the capabilities, simulate locks and close the game the way the platform does (event `closing`).
import { createMinigameHost } from "@zappaloo/shared";
import type { HostFrameWindow, HostLogEntry, MinigameHost } from "@zappaloo/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MinigameLoadError,
  minigameFileUrl,
  minigameWatchStatus,
  startMinigameWatch,
  stopMinigameWatch,
  uploadMinigame,
} from "./loader.ts";
import type { MinigameFindingDto, MinigameSnapshot, MinigameStatus } from "./loader.ts";
import { DEFAULT_MOCK_SETTINGS, MockMinigameBackend } from "./mock-backend.ts";
import type { MockSettings } from "./mock-backend.ts";

/** The browser storage key of the last minigame package path (the world preview remembers its own). */
export const MINIGAME_PATH_STORAGE_KEY = "zappaloo-game-preview:minigame-path";

const FRAME_SIZES = {
  fill: { label: "Fill the area", width: "100%", height: "70vh" },
  upright: { label: "Phone, upright (390 × 844)", width: "390px", height: "844px" },
  landscape: { label: "Phone, landscape (844 × 390)", width: "844px", height: "390px" },
} as const;
type FrameSize = keyof typeof FRAME_SIZES;

interface LogLine {
  number: number;
  at: Date;
  entry: HostLogEntry;
}

function rememberedPath(): string {
  try {
    return window.localStorage.getItem(MINIGAME_PATH_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function shortJson(value: unknown): string {
  // JSON.stringify answers undefined for a value without a JSON form (the arguments of init()).
  const text = (JSON.stringify(value) as string | undefined) ?? "undefined";
  return text.length > 300 ? `${text.slice(0, 300)}…` : text;
}

function describeLine(entry: HostLogEntry): { what: string; detail: string; result: string } {
  if (entry.kind === "event") return { what: `event ${entry.event}`, detail: "", result: "" };
  if (entry.kind === "notify")
    return { what: "exit()", detail: "", result: "the game asks to close" };
  const retries = entry.retries > 0 ? ` · ${String(entry.retries)} retries` : "";
  return {
    what: `${entry.method}()`,
    detail: shortJson(entry.params),
    result: `${entry.ok ? "ok" : "error"} ${shortJson(entry.answer)} · ${String(Math.round(entry.durationMs))} ms${retries}`,
  };
}

function Findings({ findings }: { findings: MinigameFindingDto[] }) {
  if (findings.length === 0) return null;
  return (
    <ul className="minigame-findings">
      {findings.map((finding, index) => (
        <li key={`${finding.file}-${finding.code}-${String(index)}`} className={finding.severity}>
          <strong>
            {finding.severity}: {finding.file}
          </strong>{" "}
          ({finding.code}) — {finding.detail}
        </li>
      ))}
    </ul>
  );
}

export default function MinigamePreview() {
  const [snapshot, setSnapshot] = useState<MinigameSnapshot | null>(null);
  const [findings, setFindings] = useState<MinigameFindingDto[]>([]);
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [path, setPath] = useState(rememberedPath);
  const [watch, setWatch] = useState<MinigameStatus | null>(null);
  const [settings, setSettings] = useState<MockSettings>(DEFAULT_MOCK_SETTINGS);
  const [size, setSize] = useState<FrameSize>("fill");
  const [frameKey, setFrameKey] = useState(0);
  const [closed, setClosed] = useState(false);
  const [log, setLog] = useState<LogLine[]>([]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const frame = useRef<HTMLIFrameElement>(null);
  const host = useRef<MinigameHost | null>(null);
  const lineNumber = useRef(0);
  const adoptedRevision = useRef(0);
  const mock = useRef<MockMinigameBackend | null>(null);

  useEffect(() => {
    try {
      if (path.trim() === "") window.localStorage.removeItem(MINIGAME_PATH_STORAGE_KEY);
      else window.localStorage.setItem(MINIGAME_PATH_STORAGE_KEY, path);
    } catch {
      // The path is only a convenience.
    }
  }, [path]);

  /** Shows a package: the session of the mock host stays while it is the same game. */
  const adopt = (next: MinigameSnapshot): void => {
    if (mock.current === null || snapshot?.manifest.id !== next.manifest.id) {
      mock.current = new MockMinigameBackend(next.manifest, () => settingsRef.current);
    } else {
      mock.current.setManifest(next.manifest);
    }
    setSnapshot(next);
    setFindings(next.findings);
    setMessage(undefined);
    setClosed(false);
    setFrameKey((key) => key + 1);
  };

  // Watching: the server revalidates when the file changes; a new revision with a valid package reloads the game.
  // One interval while watching: a render (every SDK call logs one) must not reset it, so `adopt` is read via a ref.
  const adoptNow = useRef(adopt);
  useEffect(() => {
    adoptNow.current = adopt;
  });
  const watching = watch?.active === true;
  useEffect(() => {
    if (!watching) return;
    const timer = window.setInterval(() => {
      void minigameWatchStatus().then(
        (status) => {
          setWatch(status);
          if (status.snapshot !== undefined && status.revision !== adoptedRevision.current) {
            adoptedRevision.current = status.revision;
            adoptNow.current(status.snapshot);
          }
          if (status.error !== undefined) {
            setMessage(status.error.message);
            setFindings(status.error.findings);
          }
        },
        () => undefined,
      );
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [watching]);

  // The host of the frame: it listens before the game loads, so the SDK's greeting is never missed.
  const token = snapshot?.token;
  useEffect(() => {
    const backend = mock.current;
    if (token === undefined || backend === null || closed) return;
    const next = createMinigameHost({
      backend,
      // A real window takes more kinds of transfer than the host ever sends.
      frameWindow: () =>
        (frame.current?.contentWindow ?? null) as unknown as HostFrameWindow | null,
      listen: (handler) => {
        const listener = (event: MessageEvent): void => {
          handler({ source: event.source, data: event.data as unknown });
        };
        window.addEventListener("message", listener);
        return () => {
          window.removeEventListener("message", listener);
        };
      },
      onLog: (entry) => {
        // The number is taken outside the updater, which React may run twice.
        const line = { number: ++lineNumber.current, at: new Date(), entry };
        setLog((lines) => [line, ...lines].slice(0, 300));
      },
      onExit: () => {
        void close();
      },
    });
    host.current = next;
    return () => {
      next.dispose();
      host.current = null;
    };
    // The host belongs to one frame: a new token or a restart makes a new one.
  }, [token, frameKey, closed]);

  // The app is hidden (another tab, the lock screen): the game pauses and resumes, as in the platform (4.2).
  useEffect(() => {
    const onVisibility = (): void => {
      host.current?.emit(document.hidden ? "pause" : "resume");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  async function close(): Promise<void> {
    await host.current?.closing();
    setClosed(true);
  }

  async function run(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
      setFindings(error instanceof MinigameLoadError ? error.findings : []);
    } finally {
      setBusy(false);
    }
  }

  const manifest = snapshot?.manifest;
  const frameSize = FRAME_SIZES[size];
  const entrypointUrl = useMemo(
    () =>
      snapshot === null ? undefined : minigameFileUrl(snapshot.token, snapshot.manifest.entrypoint),
    [snapshot],
  );

  return (
    <main className="preview-app minigame-preview">
      <header className="preview-header">
        <div>
          <p className="eyebrow">Developer tool</p>
          <h1>Minigame preview</h1>
        </div>
        <p className="preview-state" role="status" aria-live="polite">
          {busy
            ? "Loading and validating minigame…"
            : manifest === undefined
              ? "No minigame loaded"
              : `${manifest.name} ${manifest.version} · SDK ${String(manifest.sdkVersion)}`}
        </p>
      </header>

      <section className="preview-toolbar" aria-label="Minigame source">
        <form
          className="package-picker"
          onSubmit={(event) => {
            event.preventDefault();
            if (file === null) return;
            void run(async () => {
              adopt(await uploadMinigame(file));
            });
          }}
        >
          <label>
            Minigame package
            <input
              accept=".tar.gz,.tgz,application/gzip"
              aria-label="Minigame package"
              disabled={busy}
              onChange={(event) => {
                setFile(event.currentTarget.files?.[0] ?? null);
              }}
              type="file"
            />
          </label>
          <button disabled={file === null || busy} type="submit">
            Load package
          </button>
        </form>
        <section className="local-package-controls" aria-labelledby="minigame-watch-heading">
          <h2 id="minigame-watch-heading">Local minigame package</h2>
          <p role="status" aria-live="polite">
            {watch?.active === true
              ? `Watching ${watch.archivePath ?? "the package"} for changes${watch.loading ? " · validating…" : ""}.`
              : "Enter the absolute path of a minigame package in the preview server environment."}
          </p>
          <div className="local-package-actions">
            <label>
              Absolute package path
              <input
                aria-label="Local minigame package path"
                autoComplete="off"
                disabled={watch?.active === true || busy}
                onChange={(event) => {
                  setPath(event.currentTarget.value);
                }}
                placeholder="/workspaces/hz-event-assets/puzzle.tar.gz"
                spellCheck={false}
                type="text"
                value={path}
              />
            </label>
            <button
              disabled={!path.trim().startsWith("/") || busy || watch?.active === true}
              onClick={() => {
                void run(async () => {
                  const status = await startMinigameWatch(path.trim());
                  setWatch(status);
                  if (status.snapshot !== undefined) {
                    adoptedRevision.current = status.revision;
                    adopt(status.snapshot);
                  }
                  if (status.error !== undefined) {
                    setMessage(status.error.message);
                    setFindings(status.error.findings);
                  }
                });
              }}
              type="button"
            >
              Preview and watch
            </button>
            {watch?.active === true && (
              <button
                disabled={busy}
                onClick={() => {
                  void run(async () => {
                    setWatch(await stopMinigameWatch());
                  });
                }}
                type="button"
              >
                Stop watching
              </button>
            )}
          </div>
        </section>
      </section>

      {message !== undefined && (
        <section className="load-error" role="alert">
          <p>{message}</p>
        </section>
      )}
      <Findings findings={findings} />

      {manifest !== undefined && (
        <>
          <section className="selection-controls" aria-label="Mock host">
            <label>
              Player name
              <input
                aria-label="Player name"
                onChange={(event) => {
                  const playerName = event.currentTarget.value;
                  setSettings((current) => ({ ...current, playerName }));
                }}
                type="text"
                value={settings.playerName}
              />
            </label>
            <label>
              <input
                checked={settings.capabilities.progress}
                onChange={(event) => {
                  const progress = event.currentTarget.checked;
                  setSettings((current) => ({
                    ...current,
                    capabilities: { ...current.capabilities, progress },
                  }));
                }}
                type="checkbox"
              />{" "}
              Capability progress
            </label>
            <label>
              <input
                checked={settings.capabilities.leaderboard}
                onChange={(event) => {
                  const leaderboard = event.currentTarget.checked;
                  setSettings((current) => ({
                    ...current,
                    capabilities: { ...current.capabilities, leaderboard },
                  }));
                }}
                type="checkbox"
              />{" "}
              Capability leaderboard
            </label>
            <label>
              <input
                checked={settings.simulateLocks}
                onChange={(event) => {
                  const simulateLocks = event.currentTarget.checked;
                  setSettings((current) => ({ ...current, simulateLocks }));
                }}
                type="checkbox"
              />{" "}
              Simulate locks (variants with <code>requires</code>)
            </label>
            <label>
              Frame size
              <select
                aria-label="Frame size"
                onChange={(event) => {
                  setSize(event.currentTarget.value as FrameSize);
                }}
                value={size}
              >
                {Object.entries(FRAME_SIZES).map(([id, entry]) => (
                  <option key={id} value={id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
          </section>
          <p className="minigame-note">
            The player name, the capabilities and the locks are read at <code>init()</code>: restart
            the game to apply a change. Mode <code>preview</code>; every variant is open unless
            locks are simulated.
          </p>
          <section className="selection-controls" aria-label="Game controls">
            <button
              onClick={() => {
                setClosed(false);
                setFrameKey((key) => key + 1);
              }}
              type="button"
            >
              Restart game
            </button>
            <button
              onClick={() => {
                host.current?.emit("pause");
              }}
              type="button"
            >
              Send pause
            </button>
            <button
              onClick={() => {
                host.current?.emit("resume");
              }}
              type="button"
            >
              Send resume
            </button>
            <button
              disabled={closed}
              onClick={() => {
                void close();
              }}
              type="button"
            >
              Close game (closing)
            </button>
            <button
              onClick={() => {
                mock.current?.reset();
                setLog([]);
                setClosed(false);
                setFrameKey((key) => key + 1);
              }}
              type="button"
            >
              Reset session
            </button>
          </section>
        </>
      )}

      <section className="preview-viewport minigame-viewport" aria-label="Minigame frame">
        {entrypointUrl !== undefined && !closed ? (
          <iframe
            key={frameKey}
            ref={frame}
            className="minigame-frame"
            // No allow-same-origin: the game has no origin of its own, as in the platform (4.2, MG-04).
            sandbox="allow-scripts"
            src={entrypointUrl}
            style={{ width: frameSize.width, height: frameSize.height }}
            title={manifest?.name ?? "Minigame"}
          />
        ) : (
          <p className="empty-world">
            {closed ? "The game was closed." : "Load a minigame package to run it here."}
          </p>
        )}
      </section>

      <section aria-label="SDK calls">
        <h2>SDK calls</h2>
        {log.length === 0 ? (
          <p>No call yet.</p>
        ) : (
          <table className="minigame-log">
            <thead>
              <tr>
                <th>#</th>
                <th>Time</th>
                <th>Call</th>
                <th>Arguments</th>
                <th>Answer</th>
              </tr>
            </thead>
            <tbody>
              {log.map((line) => {
                const text = describeLine(line.entry);
                return (
                  <tr
                    key={line.number}
                    className={line.entry.kind === "call" && !line.entry.ok ? "failed" : undefined}
                  >
                    <td>{line.number}</td>
                    <td>{line.at.toLocaleTimeString()}</td>
                    <td>{text.what}</td>
                    <td>
                      <code>{text.detail}</code>
                    </td>
                    <td>
                      <code>{text.result}</code>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
