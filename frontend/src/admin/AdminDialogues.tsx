// Erlebniswelt › Dialoge (sw-architecture.md 6.2, 14.4; CNT-02, CNT-03, CNT-08, CNT-09; UX mock `admin-world`, variants
// "Dialoge" and "Dialog bearbeiten"): the dialogues of the game world, each with the figure's name, a greeting for the
// speech bubble, lines in Markdown, an optional portrait picked from the portrait library (CNT-11, story 6.4g; it is
// uploaded in the tab Porträts, not here) and the objects that show it. The Kennung (the id, CNT-12) is
// suggested from the name while the dialogue is new, until the admin edits it by hand, and can be changed later; a
// taken or invalid one is shown at the field. Deleting needs a long press and is refused while
// an object or the stage of a quest shows the dialogue (decided 2026-12-02, mock question 73).
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  DIALOGUE_LIMITS,
  dialogueDetailSchema,
  dialogueSlug,
  isDialogueId,
  dialoguesResponseSchema,
  portraitsResponseSchema,
} from "@zappaloo/shared";
import type { DialogueDetail, DialogueUse } from "@zappaloo/shared";
import Markdown from "../app/Markdown.tsx";
import { apiRequest } from "../app/api.ts";
import { useAdminCall, useAdminData, useErrorText } from "./data.ts";
import { pictureUrl } from "./portrait-url.ts";
import { useQuestStateLabel } from "./quest-labels.ts";
import { HoldButton } from "./ui.tsx";

const PATH = "/api/admin/dialogues";

/**
 * "Kirche › pastor": the object as the admin knows it; for the stage of a quest, "Quest «Die Ringe», Ringe suchen:
 * Kirche › pastor".
 */
function useName(): (use: DialogueUse) => string {
  const { t } = useTranslation();
  const stateLabel = useQuestStateLabel();
  return (use) => {
    const object = `${use.mapName ?? use.map} › ${use.object}`;
    if (use.quest === undefined) return object;
    const names = Array.from({ length: use.quest.stages }, (_, index) =>
      index + 1 === use.quest?.stage ? use.quest.stageName : null,
    );
    return t("admin.dialogues.questUse", {
      quest: use.quest.title,
      state: stateLabel(use.quest.stage, names),
      object,
    });
  };
}

export default function AdminDialogues() {
  const { t } = useTranslation();
  const name = useName();
  const { data, reload } = useAdminData(PATH, dialoguesResponseSchema);
  /** The dialogue being edited: its id, `new` for a new one, or none for the list. */
  const [editing, setEditing] = useState<string>();
  /** Counts the dialogues opened from the list, so that a new id after saving does not start the editor over. */
  const [opened, setOpened] = useState(0);
  const open = (id: string) => {
    setOpened((count) => count + 1);
    setEditing(id);
  };
  if (!data) return null;
  if (editing !== undefined) {
    return (
      <DialogueEditor
        key={opened}
        id={editing === "new" ? undefined : editing}
        onSwitch={setEditing}
        onBack={() => {
          setEditing(undefined);
          reload();
        }}
      />
    );
  }
  return (
    <section className="card" aria-labelledby="dialogues-title">
      <div className="row">
        <b id="dialogues-title" className="grow">
          {t("admin.dialogues.title")}
        </b>
        <button
          type="button"
          className="btn soft sm"
          onClick={() => {
            open("new");
          }}
        >
          {t("admin.dialogues.add")}
        </button>
      </div>
      {data.dialogues.length === 0 ? (
        <p className="hint">{t("admin.dialogues.none")}</p>
      ) : (
        <ul className="list">
          {data.dialogues.map((dialogue) => (
            <li key={dialogue.id} className="li li-row">
              <button
                type="button"
                className="li-main"
                aria-label={t("admin.dialogues.edit", { name: dialogue.npcName })}
                onClick={() => {
                  open(dialogue.id);
                }}
              >
                <span className="grow">
                  <b>{dialogue.npcName}</b> <span className="tag line">{dialogue.id}</span>
                  <span className="hint">
                    {t("admin.dialogues.lines", { count: dialogue.lines })} ·{" "}
                    {dialogue.usedBy.length === 0
                      ? t("admin.dialogues.unused")
                      : dialogue.usedBy.map(name).join(", ")}
                  </span>
                </span>
              </button>
              <span className="chevron">›</span>
            </li>
          ))}
        </ul>
      )}
      <span className="hint">{t("admin.dialogues.hint")}</span>
    </section>
  );
}

function DialogueEditor({
  id,
  onSwitch,
  onBack,
}: {
  id: string | undefined;
  /** Goes to another dialogue after saving: a new one is edited under its id from then on. */
  onSwitch: (id: string) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const name = useName();
  const call = useAdminCall();
  const errorText = useErrorText({ portrait_not_found: t("admin.dialogues.portraitGone") });
  const [dialogueId, setDialogueId] = useState("");
  /** Whether the admin typed in the Kennung of a new dialogue: from then on the name no longer suggests one. */
  const [idEdited, setIdEdited] = useState(false);
  /** The message at the Kennung field: taken, or breaking the rules (CNT-12). */
  const [idError, setIdError] = useState<string>();
  const { data: library } = useAdminData("/api/admin/portraits", portraitsResponseSchema);
  /** The portrait picked for the dialogue; null: none (CNT-11). */
  const [portraitId, setPortraitId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DialogueDetail>();
  const [loaded, setLoaded] = useState(id === undefined);
  const [npcName, setNpcName] = useState("");
  const [greeting, setGreeting] = useState("");
  const [lines, setLines] = useState<string[]>([""]);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  /** The id of the dialogue the editor already holds, so that saving under a new id does not load it again. */
  const known = useRef<string>(undefined);
  /** The latest error texts for the effect below, which must not run again when they are made again. */
  const errors = useRef(errorText);
  useEffect(() => {
    errors.current = errorText;
  });

  /** Takes a saved dialogue as it is now. */
  function take(next: DialogueDetail) {
    known.current = next.id;
    setDetail(next);
    setDialogueId(next.id);
    setNpcName(next.npcName);
    setGreeting(next.greeting);
    setLines(next.lines);
    setPortraitId(next.portraitId);
  }

  useEffect(() => {
    if (id === undefined || known.current === id) return undefined;
    let cancelled = false;
    void apiRequest("GET", `${PATH}/${id}`).then((result) => {
      const parsed = dialogueDetailSchema.safeParse(result.body);
      if (cancelled) return;
      if (result.ok && parsed.success) {
        take(parsed.data);
        setLoaded(true);
      } else {
        setError(errors.current(result.errorCode));
      }
    });
    return () => {
      cancelled = true;
    };
    // It loads once per dialogue; saving under a new id does not load it again (`known`).
  }, [id]);

  async function save(form: SubmitEvent<HTMLFormElement>) {
    form.preventDefault();
    const wanted = dialogueId.trim();
    if (!isDialogueId(wanted)) {
      setSaved(false);
      setIdError(t("admin.dialogues.idInvalid"));
      return;
    }
    const body = {
      id: wanted,
      npcName: npcName.trim(),
      greeting: greeting.trim(),
      lines: lines.map((line) => line.trim()),
      portraitId,
    };
    const result =
      id === undefined ? await call("POST", PATH, body) : await call("PUT", `${PATH}/${id}`, body);
    const parsed = dialogueDetailSchema.safeParse(result.body);
    if (result.ok && parsed.success) {
      setError(undefined);
      setIdError(undefined);
      setSaved(true);
      take(parsed.data);
      // A new dialogue is edited under its id from now on.
      if (parsed.data.id !== id) onSwitch(parsed.data.id);
    } else if (result.errorCode === "dialogue_id_taken") {
      setSaved(false);
      setError(undefined);
      setIdError(t("admin.dialogues.idTaken"));
    } else {
      setSaved(false);
      setError(errorText(result.errorCode));
    }
  }

  async function remove() {
    if (id === undefined) return;
    const result = await call("DELETE", `${PATH}/${id}`);
    if (result.ok) {
      onBack();
      return;
    }
    const used = (result.body as { used?: DialogueUse[] } | undefined)?.used;
    setError(
      result.errorCode === "dialogue_in_use" && used !== undefined
        ? t("admin.dialogues.inUse", { objects: used.map(name).join(", ") })
        : errorText(result.errorCode),
    );
  }

  function move(index: number, by: -1 | 1) {
    const next = [...lines];
    const [line] = next.splice(index, 1);
    if (line !== undefined) next.splice(index + by, 0, line);
    setLines(next);
    setSaved(false);
  }

  if (!loaded) {
    return error === undefined ? null : (
      <p role="alert" className="error">
        {error}
      </p>
    );
  }
  const filled = lines.some((line) => line.trim() !== "");
  return (
    <form className="stack" onSubmit={(form) => void save(form)}>
      <button type="button" className="btn ghost sm" onClick={onBack}>
        {t("admin.dialogues.back")}
      </button>
      <div className="row">
        <h2 className="h2 grow">
          {npcName.trim() === "" ? t("admin.dialogues.newTitle") : npcName}
        </h2>
        {detail !== undefined && <span className="tag line">{detail.id}</span>}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="card grid-2">
        <label className="field">
          <span>{t("admin.dialogues.npcName")}</span>
          <input
            className="input"
            value={npcName}
            maxLength={DIALOGUE_LIMITS.npcName}
            required
            onChange={(event) => {
              setNpcName(event.target.value);
              if (id === undefined && !idEdited) {
                setDialogueId(dialogueSlug(event.target.value));
                setIdError(undefined);
              }
              setSaved(false);
            }}
          />
        </label>
        <label className="field">
          <span>{t("admin.dialogues.id")}</span>
          <input
            className="input"
            value={dialogueId}
            maxLength={DIALOGUE_LIMITS.id}
            required
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={idError !== undefined}
            aria-describedby="dialogue-id-hint"
            onChange={(event) => {
              setDialogueId(event.target.value);
              setIdEdited(true);
              setIdError(undefined);
              setSaved(false);
            }}
          />
          {idError === undefined ? (
            <small id="dialogue-id-hint" className="hint">
              {id === undefined
                ? t("admin.dialogues.idNew")
                : t("admin.dialogues.idHint", { id: detail?.id ?? id })}
            </small>
          ) : (
            <small id="dialogue-id-hint" role="alert" className="error">
              {idError}
            </small>
          )}
        </label>
        <label className="field grid-span">
          <span>{t("admin.dialogues.greeting")}</span>
          <input
            className="input"
            value={greeting}
            maxLength={DIALOGUE_LIMITS.greeting}
            onChange={(event) => {
              setGreeting(event.target.value);
              setSaved(false);
            }}
          />
          <small className="hint">
            {t("admin.dialogues.greetingHint")} ·{" "}
            {t("admin.dialogues.counter", {
              count: Array.from(greeting).length,
              max: DIALOGUE_LIMITS.greeting,
            })}
          </small>
        </label>
      </div>
      <div className="stack">
        {lines.map((line, index) => (
          <div key={index} className="card flat">
            <div className="row">
              <span className="eyebrow grow">{t("admin.dialogues.line", { n: index + 1 })}</span>
              <button
                type="button"
                className="btn ghost sm"
                aria-label={t("admin.dialogues.up", { n: index + 1 })}
                disabled={index === 0}
                onClick={() => {
                  move(index, -1);
                }}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn ghost sm"
                aria-label={t("admin.dialogues.down", { n: index + 1 })}
                disabled={index === lines.length - 1}
                onClick={() => {
                  move(index, 1);
                }}
              >
                ↓
              </button>
              <button
                type="button"
                className="btn ghost sm"
                aria-label={t("admin.dialogues.removeLine", { n: index + 1 })}
                disabled={lines.length === 1}
                onClick={() => {
                  setLines(lines.filter((_, at) => at !== index));
                  setSaved(false);
                }}
              >
                {t("admin.dialogues.remove")}
              </button>
            </div>
            <textarea
              className="input"
              aria-label={t("admin.dialogues.line", { n: index + 1 })}
              rows={2}
              maxLength={DIALOGUE_LIMITS.line}
              value={line}
              onChange={(event) => {
                setLines(lines.map((item, at) => (at === index ? event.target.value : item)));
                setSaved(false);
              }}
            />
          </div>
        ))}
        <button
          type="button"
          className="btn soft sm"
          disabled={lines.length >= DIALOGUE_LIMITS.lines}
          onClick={() => {
            setLines([...lines, ""]);
          }}
        >
          {t("admin.dialogues.addLine")}
        </button>
      </div>
      <div className="card" data-testid="dialogue-preview">
        <span className="eyebrow">{t("admin.dialogues.preview")}</span>
        <div className="card flat">
          <b className="sm">{npcName.trim() === "" ? "…" : npcName}</b>
          <Markdown text={lines[0] ?? ""} />
          <span className="hint">
            {t("game.dialogue.step", { n: 1, count: lines.length })} · {t("game.dialogue.tapNext")}
          </span>
        </div>
      </div>
      <div className="card">
        <span className="eyebrow">{t("admin.dialogues.portrait")}</span>
        <div className="chips" role="group" aria-label={t("admin.dialogues.portrait")}>
          {library?.portraits.map((portrait) => (
            <button
              key={portrait.id}
              type="button"
              className="chip"
              aria-pressed={portraitId === portrait.id}
              onClick={() => {
                setPortraitId(portrait.id);
                setSaved(false);
              }}
            >
              <img className="portrait-chip-picture" src={pictureUrl(portrait)} alt="" />
              {portrait.name}
            </button>
          ))}
          <button
            type="button"
            className="chip"
            aria-pressed={portraitId === null}
            onClick={() => {
              setPortraitId(null);
              setSaved(false);
            }}
          >
            {t("admin.dialogues.portraitNone")}
          </button>
        </div>
        <span className="hint">{t("admin.dialogues.portraitHint")}</span>
      </div>
      {id !== undefined && (
        <div className="card">
          <span className="eyebrow">{t("admin.dialogues.usedBy")}</span>
          {detail?.usedBy.length === 0 ? (
            <span className="hint">{t("admin.dialogues.unused")}</span>
          ) : (
            <ul className="list sm">
              {detail?.usedBy.map((use) => (
                <li
                  key={`${use.quest?.id ?? ""}/${String(use.quest?.stage ?? "")}/${use.map}/${use.object}`}
                  className="li"
                >
                  <span className="grow">
                    <b className="sm">{name(use)}</b>
                    {use.label !== null && <span className="hint">{use.label}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="row">
        <button
          type="submit"
          className="btn"
          disabled={!filled || npcName.trim() === "" || dialogueId.trim() === ""}
        >
          {t("admin.dialogues.save")}
        </button>
        {saved && (
          <span role="status" className="hint">
            {t("admin.dialogues.saved")}
          </span>
        )}
        <span className="grow" />
        {id !== undefined && (
          <HoldButton className="btn ghost sm" onConfirm={() => void remove()}>
            {t("admin.dialogues.delete")}
          </HoldButton>
        )}
      </div>
      <span className="hint">{t("admin.dialogues.deleteHint")}</span>
    </form>
  );
}
