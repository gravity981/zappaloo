// The admin page "Minispiele" (sw-architecture.md 4.7, MG-17, MG-21; UX mock `admin-minigames`): the import of a
// minigame package, the list of the imported games with their metadata, thumbnail, statistics, the objects and NPCs of
// the world that name them and the warnings of their import, the "Aktiv" switch, and the removal of a game, which
// needs the hold-button, as does the reset of one person's results in a game (MG-26). A refused package lists every
// finding and changes nothing.
import { useState } from "react";
import MinigameOverlay from "../game/MinigameOverlay.tsx";
import { minigameApiBase, serverMinigameBackend } from "../game/minigame-backend.ts";
import { useFeature } from "../app/event.ts";
import { useTranslation } from "react-i18next";
import {
  MINIGAME_LIMITS,
  minigameImportResultSchema,
  minigameRefusalSchema,
  minigamesStatusSchema,
} from "@zappaloo/shared";
import type {
  MinigameBackend,
  MinigameFindingInfo,
  MinigameItem,
  MinigamesStatus,
  MinigameStats,
} from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useSession } from "../app/session.ts";
import { useEventFormat } from "../rsvp/format.ts";
import { useAdminCall, useAdminData, usePackageErrorText } from "./data.ts";
import { HoldButton, Switch } from "./ui.tsx";

const PATH = "/api/admin/minigames";

/** The German reason of each code of the validator (MG-15); another code shows the server's detail. */
const FINDING_KEYS = {
  archive_too_large: "admin.minigames.findings.archive_too_large",
  unpacked_too_large: "admin.minigames.findings.unpacked_too_large",
  not_gzip: "admin.minigames.findings.not_gzip",
  not_tar: "admin.minigames.findings.not_tar",
  entry_type: "admin.minigames.findings.entry_type",
  entry_path: "admin.minigames.findings.entry_path",
  entry_duplicate: "admin.minigames.findings.entry_duplicate",
  too_many_files: "admin.minigames.findings.too_many_files",
  file_name: "admin.minigames.findings.file_name",
  file_type: "admin.minigames.findings.file_type",
  file_too_large: "admin.minigames.findings.file_too_large",
  file_content: "admin.minigames.findings.file_content",
  file_missing: "admin.minigames.findings.file_missing",
  json_invalid: "admin.minigames.findings.json_invalid",
  format_version: "admin.minigames.findings.format_version",
  sdk_version: "admin.minigames.findings.sdk_version",
  json_field: "admin.minigames.findings.json_field",
  entrypoint_missing: "admin.minigames.findings.entrypoint_missing",
  thumbnail_missing: "admin.minigames.findings.thumbnail_missing",
  thumbnail_size: "admin.minigames.findings.thumbnail_size",
  sdk_script_missing: "admin.minigames.findings.sdk_script_missing",
} as const;
type FindingCode = keyof typeof FINDING_KEYS;

/** The reason of a finding in words, or the server's detail for a code the page does not know. */
function reasonOf(
  t: (key: (typeof FINDING_KEYS)[FindingCode]) => string,
  finding: MinigameFindingInfo,
): string {
  return finding.code in FINDING_KEYS
    ? t(FINDING_KEYS[finding.code as FindingCode])
    : finding.detail;
}

type Person = MinigameStats["people"][number];

/** A person's name; with the username (or the number) added when another person in the list has the same name (MG-26). */
function personLabel(person: Person, all: readonly Person[]): string {
  if (all.filter((other) => other.name === person.name).length < 2) return person.name;
  return `${person.name} (${person.username ?? `#${String(person.id)}`})`;
}

/** The size of a package as «1,2 MB». */
function sizeText(bytes: number, language: string): string {
  const format = (value: number, unit: string) =>
    `${value.toLocaleString(language, { maximumFractionDigits: 1 })} ${unit}`;
  if (bytes >= 1024 * 1024) return format(bytes / (1024 * 1024), "MB");
  return format(Math.max(bytes / 1024, 0.1), "KB");
}

/** The backend of the admin's test play (MG-22): the test routes, which store nothing. */
function testBackend(gameId: string, csrfToken: string | null): MinigameBackend {
  return serverMinigameBackend({ base: minigameApiBase(gameId, "test"), csrfToken });
}

export default function AdminMinigamesPage() {
  const { t, i18n } = useTranslation();
  const format = useEventFormat();
  const errorText = usePackageErrorText(MINIGAME_LIMITS.archiveBytes);
  const call = useAdminCall();
  const { csrfToken } = useSession();
  const { data, failed, replace } = useAdminData(PATH, minigamesStatusSchema);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<string>();
  const [findings, setFindings] = useState<MinigameFindingInfo[]>();
  // The game under test with its backend, made once when "Testen" is pressed: a render of the page keeps both.
  const [testing, setTesting] = useState<{ game: MinigameItem; backend: MinigameBackend }>();
  const platformOn = useFeature("minigames");

  function show(status: MinigamesStatus) {
    replace({ games: status.games });
  }

  async function importFile(file: File) {
    setBusy(true);
    setError(undefined);
    setSaved(undefined);
    setFindings(undefined);
    // The server reads a package only under its own media type; the browser names the file differently.
    const archive = new Blob([file], { type: "application/vnd.zappaloo.minigame" });
    const result = await apiRequest("POST", PATH, { csrfToken, raw: archive });
    setBusy(false);
    const imported = minigameImportResultSchema.safeParse(result.body);
    if (result.ok && imported.success) {
      show(imported.data);
      const game = imported.data.games.find((item) => item.id === imported.data.id);
      setSaved(
        t(imported.data.replaced ? "admin.minigames.replaced" : "admin.minigames.added", {
          name: game?.name ?? imported.data.id,
        }),
      );
      return;
    }
    const refusal = minigameRefusalSchema.safeParse(result.body);
    if (result.status === 422 && refusal.success) {
      setFindings(refusal.data.findings);
      return;
    }
    setError(errorText(result.errorCode));
  }

  async function change(method: "PUT" | "DELETE", path: string, body?: unknown) {
    setBusy(true);
    setError(undefined);
    setSaved(undefined);
    setFindings(undefined);
    const result = await call(method, path, body);
    setBusy(false);
    const status = minigamesStatusSchema.safeParse(result.body);
    if (result.ok && status.success) {
      show(status.data);
      return true;
    }
    setError(errorText(result.errorCode));
    return false;
  }

  if (failed) {
    return (
      <>
        <div className="row">
          <h1 className="grow">{t("admin.minigames.title")}</h1>
        </div>
        <p role="alert" className="error">
          {errorText(failed)}
        </p>
      </>
    );
  }
  if (!data) return null;

  return (
    <>
      <div className="row">
        <h1 className="grow">{t("admin.minigames.title")}</h1>
      </div>
      <section className="card" aria-labelledby="minigames-import">
        <b id="minigames-import">{t("admin.minigames.importTitle")}</b>
        <span className="hint">{t("admin.minigames.importHint")}</span>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <label className="btn soft sm">
            {busy ? t("admin.minigames.importing") : t("admin.minigames.importButton")}
            <input
              type="file"
              accept=".tar.gz,application/gzip"
              hidden
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void importFile(file);
              }}
            />
          </label>
          {saved && (
            <span role="status" className="hint">
              {saved}
            </span>
          )}
        </div>
        {findings && (
          <div className="card flat">
            <b className="sm">{t("admin.minigames.refusedTitle")}</b>
            <span className="hint">{t("admin.minigames.refusedHint")}</span>
            <ul className="list sm">
              {findings.map((finding, index) => (
                <li key={`${finding.file}-${finding.code}-${String(index)}`}>
                  {finding.file}: {reasonOf(t, finding)}
                  {finding.detail && <span className="hint"> ({finding.detail})</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {data.games.length === 0 ? (
        <p className="hint">{t("admin.minigames.none")}</p>
      ) : (
        <>
          <b className="eyebrow">{t("admin.minigames.count", { count: data.games.length })}</b>
          {data.games.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              busy={busy}
              size={sizeText(game.sizeBytes, i18n.language)}
              imported={t("admin.minigames.importedAt", {
                date: format.date(game.importedAt),
                time: format.time(game.importedAt),
              })}
              onActive={(active) => {
                void change("PUT", `${PATH}/${encodeURIComponent(game.id)}/active`, { active });
              }}
              onRemove={() => {
                void change("DELETE", `${PATH}/${encodeURIComponent(game.id)}`);
              }}
              onReset={(person) => {
                void change(
                  "DELETE",
                  `${PATH}/${encodeURIComponent(game.id)}/people/${String(person.id)}`,
                ).then((done) => {
                  if (done) {
                    setSaved(
                      t("admin.minigames.resetDone", { name: person.name, game: game.name }),
                    );
                  }
                });
              }}
              canTest={platformOn}
              onTest={() => {
                setTesting({ game, backend: testBackend(game.id, csrfToken) });
              }}
            />
          ))}
        </>
      )}
      {testing && (
        <MinigameOverlay
          game={testing.game}
          backend={testing.backend}
          onClose={() => {
            setTesting(undefined);
          }}
        />
      )}
    </>
  );
}

function GameCard({
  game,
  busy,
  size,
  imported,
  onActive,
  onRemove,
  onReset,
  canTest,
  onTest,
}: {
  game: MinigameItem;
  busy: boolean;
  size: string;
  imported: string;
  onActive: (active: boolean) => void;
  onRemove: () => void;
  onReset: (person: { id: number; name: string }) => void;
  canTest: boolean;
  onTest: () => void;
}) {
  const { t } = useTranslation();
  const { scoring } = game;
  /** The person whose results the admin is about to reset (MG-26), by id; "" while none is chosen. */
  const [person, setPerson] = useState("");
  const chosen = game.stats.people.find((entry) => String(entry.id) === person);
  return (
    <section className="card minigame" aria-labelledby={`game-${game.id}`}>
      <div className="row">
        {game.thumbnail !== null ? (
          <img className="minigame-thumb" src={game.thumbnail} alt="" width={64} height={64} />
        ) : (
          <div className="minigame-thumb" aria-hidden="true" />
        )}
        <div className="grow">
          <b id={`game-${game.id}`}>{game.name}</b>
          <span className="hint">
            {game.id} · {t("admin.minigames.version", { version: game.version })}
          </span>
        </div>
        <span className={game.active ? "tag ok" : "tag line"}>
          {t(game.active ? "admin.minigames.active" : "admin.minigames.inactive")}
        </span>
        <Switch
          checked={game.active}
          label={t("admin.minigames.switch", { name: game.name })}
          disabled={busy}
          onChange={onActive}
        />
      </div>
      <p>{game.description}</p>
      <dl className="facts">
        <dt>{t("admin.minigames.author")}</dt>
        <dd>{game.author}</dd>
        <dt>{t("admin.minigames.engine")}</dt>
        <dd>
          {game.engine.name} {game.engine.version}
        </dd>
        <dt>{t("admin.minigames.scoring")}</dt>
        <dd>
          {t(`admin.minigames.scoringTypes.${scoring.type}`)}
          {scoring.unit !== undefined && ` (${scoring.unit})`}
          {scoring.ranking !== "none" && `, ${t(`admin.minigames.rankings.${scoring.ranking}`)}`}
        </dd>
        {game.variantLabel !== null && (
          <>
            <dt>{game.variantLabel}</dt>
            <dd>{game.variants.map((variant) => variant.name).join(", ")}</dd>
          </>
        )}
        <dt>{t("admin.minigames.import")}</dt>
        <dd>
          {imported} · {size}
        </dd>
      </dl>

      <div>
        <b className="sm">{t("admin.minigames.statsTitle")}</b>
        {game.stats.attempts === 0 ? (
          <span className="hint">{t("admin.minigames.statsNone")}</span>
        ) : (
          <>
            <span className="hint">
              {t("admin.minigames.stats", {
                count: game.stats.players,
                attempts: t("admin.minigames.attempts", { count: game.stats.attempts }),
              })}
            </span>
            {/* Completion is per variant only (4.1): one line per variant, or one for a game without variants. */}
            {game.variants.length === 0 ? (
              <span className="hint">
                {t("admin.minigames.completed", {
                  count: game.stats.completions[0]?.guests ?? 0,
                })}
              </span>
            ) : (
              <>
                <span className="hint">{t("admin.minigames.completedTitle")}</span>
                <ul className="list sm">
                  {game.variants.map((variant) => (
                    <li key={variant.id}>
                      {t("admin.minigames.completedVariant", {
                        variant: variant.name,
                        count:
                          game.stats.completions.find((entry) => entry.variant === variant.id)
                            ?.guests ?? 0,
                      })}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>

      {game.stats.people.length > 0 && (
        <div className="card flat">
          <b className="sm">{t("admin.minigames.resetTitle")}</b>
          <div className="row">
            <select
              className="input auto grow"
              aria-label={t("admin.minigames.resetPerson")}
              value={chosen === undefined ? "" : person}
              disabled={busy}
              onChange={(event) => {
                setPerson(event.target.value);
              }}
            >
              <option value="">{t("admin.minigames.resetChoose")}</option>
              {game.stats.people.map((entry) => (
                <option key={entry.id} value={String(entry.id)}>
                  {personLabel(entry, game.stats.people)}
                </option>
              ))}
            </select>
            <HoldButton
              disabled={busy || chosen === undefined}
              onConfirm={() => {
                if (chosen === undefined) return;
                setPerson("");
                onReset(chosen);
              }}
            >
              {t("admin.minigames.resetButton")}
            </HoldButton>
          </div>
          <span className="hint">{t("admin.minigames.resetHint")}</span>
        </div>
      )}

      <div>
        <b className="sm">{t("admin.minigames.usedTitle")}</b>
        {game.usedBy.length === 0 ? (
          <span className="hint">{t("admin.minigames.usedNone")}</span>
        ) : (
          <ul className="list sm">
            {game.usedBy.map((use) => (
              <li key={`${use.map}/${use.object}`}>
                {t(use.kind === "npc" ? "admin.minigames.usedNpc" : "admin.minigames.usedObject", {
                  map: use.map,
                  object: use.label ?? use.object,
                })}
              </li>
            ))}
          </ul>
        )}
      </div>

      {game.warnings.length > 0 && (
        <div className="card flat">
          <b className="sm">{t("admin.minigames.warningsTitle")}</b>
          <ul className="list sm">
            {game.warnings.map((warning, index) => (
              <li key={`${warning.file}-${warning.code}-${String(index)}`}>
                <span className="tag warn">{t("admin.minigames.warning")}</span> {warning.file}:{" "}
                {reasonOf(t, warning)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="row">
        <button type="button" className="btn soft sm" disabled={busy || !canTest} onClick={onTest}>
          {t("admin.minigames.test")}
        </button>
        <span className="grow" />
        <HoldButton disabled={busy} onConfirm={onRemove}>
          {t("admin.minigames.remove")}
        </HoldButton>
      </div>
      <span className="hint">
        {t(canTest ? "admin.minigames.testHint" : "admin.minigames.testOff")}
      </span>
      <span className="hint">{t("admin.minigames.removeHint")}</span>
    </section>
  );
}
