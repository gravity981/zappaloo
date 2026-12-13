// Erlebniswelt › Quests (sw-architecture.md 3.10, QST-01, QST-07; UX mock `admin-world`, variants "Quests", "Neue
// Quest", "Quest bearbeiten: …"): the quests in the admin's order, each with its start, its stages and their tasks,
// and per state of the guest the entry an NPC shows (a dialogue, "normale Aktion", or none: the row before holds).
// The editor of an existing quest lists the guests with progress, each with a hold-button that resets the quest for
// that guest. Objects the active world no longer has are marked "fehlt im Paket" and kept when the quest is saved.
import { useMemo, useState } from "react";
import type { SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { QUEST_LIMITS, questGuestsSchema, questsAdminSchema } from "@zappaloo/shared";
import type { QuestAdmin, QuestChoices, QuestRequest, QuestsAdmin } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useAdminCall, useAdminData, useErrorText } from "./data.ts";
import DiscoveryIconField from "./DiscoveryIconField.tsx";
import { useQuestStateLabel } from "./quest-labels.ts";
import { HoldButton } from "./ui.tsx";

const PATH = "/api/admin/world/quests";
/** The entry "normale Aktion" in a cell of the stage dialogues; dialogue ids are lower case letters, digits and dashes. */
const NORMAL = "@normal";
/** The kinds of a task, in the order of the editor's list. */
const KINDS = ["collect", "talk"] as const;

/** `<map>/<object>`; map ids have no slash. */
const keyOf = (map: string, object: string) => `${map}/${object}`;
const split = (key: string) => {
  const slash = key.indexOf("/");
  return { map: key.slice(0, slash), object: key.slice(slash + 1) };
};

interface TaskDraft {
  key: number;
  kind: "collect" | "talk";
  /** `<map>/<object>`, empty until one is picked. */
  object: string;
}
interface StageDraft {
  key: number;
  name: string;
  hint: string;
  tasks: TaskDraft[];
}
/** A row of the stage dialogues: "nicht begonnen", a stage by its key, or "abgeschlossen". */
type RowKey = "start" | number | "done";
const START_ROW: RowKey = "start";
interface Draft {
  title: string;
  /** The start hint (QST-10). */
  startHint: string;
  /** The start NPC as `<map>/<object>`; null for "Sofort aktiv", "" while none is picked. */
  start: string | null;
  stages: StageDraft[];
  /** The NPCs with a column in the stage dialogues. */
  columns: string[];
  /** `<row>|<npc>` → "" (none), NORMAL or a dialogue id. */
  cells: Record<string, string>;
}

let nextKey = 1;
const newKey = () => nextKey++;

function draftOf(quest: QuestAdmin | undefined): Draft {
  if (quest === undefined)
    return { title: "", startHint: "", start: null, stages: [], columns: [], cells: {} };
  const stages = quest.stages.map((stage) => ({
    key: newKey(),
    name: stage.name ?? "",
    hint: stage.hint ?? "",
    tasks: stage.tasks.map((task) => ({
      key: newKey(),
      kind: task.kind,
      object: keyOf(task.map, task.object),
    })),
  }));
  const rowOf = (stage: number): RowKey =>
    stage === 0 ? "start" : stage > stages.length ? "done" : (stages[stage - 1]?.key ?? "done");
  const columns: string[] = [];
  const cells: Record<string, string> = {};
  for (const entry of quest.dialogues) {
    const npc = keyOf(entry.map, entry.object);
    if (!columns.includes(npc)) columns.push(npc);
    cells[`${String(rowOf(entry.stage))}|${npc}`] = entry.dialogue ?? NORMAL;
  }
  return {
    title: quest.title,
    startHint: quest.startHint ?? "",
    start: quest.start === null ? null : keyOf(quest.start.map, quest.start.object),
    stages,
    columns,
    cells,
  };
}

/** The rows of the stage dialogues of a draft, in order: "nicht begonnen" (with a start), the stages, "abgeschlossen". */
function rowsOf(draft: Draft): RowKey[] {
  if (draft.stages.length === 0) return [];
  return [
    ...(draft.start === null ? [] : (["start"] as const)),
    ...draft.stages.map((stage) => stage.key),
    "done",
  ];
}

function requestOf(draft: Draft): QuestRequest {
  const number = (row: RowKey) =>
    row === "start"
      ? 0
      : row === "done"
        ? draft.stages.length + 1
        : draft.stages.findIndex((stage) => stage.key === row) + 1;
  return {
    title: draft.title,
    startHint: draft.startHint,
    start: draft.start === null || draft.start === "" ? null : split(draft.start),
    stages: draft.stages.map((stage) => ({
      name: stage.name,
      hint: stage.hint,
      tasks: stage.tasks.map((task) => ({ kind: task.kind, ...split(task.object) })),
    })),
    dialogues: rowsOf(draft).flatMap((row) =>
      draft.columns.flatMap((npc) => {
        const cell = draft.cells[`${String(row)}|${npc}`] ?? "";
        if (cell === "") return [];
        return [{ stage: number(row), ...split(npc), dialogue: cell === NORMAL ? null : cell }];
      }),
    ),
  };
}

export default function AdminWorldQuests() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const call = useAdminCall();
  const { data, failed, replace, reload } = useAdminData(PATH, questsAdminSchema);
  /** The quest being edited: its id, `new` for a new one, or none for the list. */
  const [editing, setEditing] = useState<string>();
  /** Counts the quests opened from the list, so that the id a new quest gets on saving does not start the editor over. */
  const [opened, setOpened] = useState(0);
  const open = (id: string) => {
    setOpened((count) => count + 1);
    setEditing(id);
  };
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (failed) {
    return (
      <p role="alert" className="error">
        {errorText(failed)}
      </p>
    );
  }
  if (!data) return null;

  const quest = data.quests.find((candidate) => candidate.id === editing);
  // A quest that is gone (deleted elsewhere) shows the list again.
  if (editing === "new" || quest !== undefined) {
    return (
      <QuestEditor
        key={opened}
        quest={quest}
        data={data}
        onSaved={(list, id) => {
          replace(list);
          if (id !== editing) setEditing(id);
        }}
        onDeleted={(list) => {
          replace(list);
          setEditing(undefined);
        }}
        onBack={() => {
          setEditing(undefined);
          // Guests complete quests while the admin edits: the list shows the counts of now.
          reload();
        }}
      />
    );
  }

  async function move(index: number, by: -1 | 1) {
    if (!data) return;
    const ids = data.quests.map((quest) => quest.id);
    const [id] = ids.splice(index, 1);
    if (id === undefined) return;
    ids.splice(index + by, 0, id);
    setBusy(true);
    setError(undefined);
    const result = await call("PUT", `${PATH}/order`, { ids });
    setBusy(false);
    const parsed = questsAdminSchema.safeParse(result.body);
    if (result.ok && parsed.success) replace(parsed.data);
    else setError(errorText(result.errorCode));
  }

  const startText = (quest: QuestAdmin) =>
    quest.start === null
      ? t("admin.world.quests.startNone")
      : t("admin.world.quests.startTalk", {
          object: objectLabel(data.choices, quest.start.map, quest.start.object),
        });
  return (
    <section className="card" aria-labelledby="quests-title">
      <div className="row">
        <b id="quests-title" className="eyebrow grow">
          {t("admin.world.quests.title", { count: data.quests.length })}
        </b>
        <button
          type="button"
          className="btn soft sm"
          disabled={data.quests.length >= QUEST_LIMITS.quests}
          onClick={() => {
            open("new");
          }}
        >
          {t("admin.world.quests.add")}
        </button>
      </div>
      {data.quests.length === 0 ? (
        <p className="hint">{t("admin.world.quests.none")}</p>
      ) : (
        <ul className="list">
          {data.quests.map((quest, index) => (
            <li key={quest.id} className="li li-row">
              <button
                type="button"
                className="li-main"
                aria-label={t("admin.world.quests.edit", { title: quest.title })}
                onClick={() => {
                  open(quest.id);
                }}
              >
                <span className="grow">
                  <b>
                    {index + 1}. {quest.title}
                  </b>
                  {quest.missing && (
                    <>
                      {" "}
                      <span className="tag warn">{t("admin.world.quests.taskMissing")}</span>
                    </>
                  )}
                  <span className="hint">
                    {startText(quest)} ·{" "}
                    {t("admin.world.quests.stages", { count: quest.stages.length })} ·{" "}
                    {t("admin.world.quests.completed", { count: quest.completed })}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="btn ghost sm"
                aria-label={t("admin.world.quests.up", { title: quest.title })}
                disabled={busy || index === 0}
                onClick={() => void move(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="btn ghost sm"
                aria-label={t("admin.world.quests.down", { title: quest.title })}
                disabled={busy || index === data.quests.length - 1}
                onClick={() => void move(index, 1)}
              >
                ↓
              </button>
              <span className="chevron">›</span>
            </li>
          ))}
        </ul>
      )}
      <span className="hint">{t("admin.world.quests.listHint")}</span>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}

/** "Kirche › kuester" for an object of the active world; the map's name when it has one. */
function objectLabel(choices: QuestChoices, map: string, object: string): string {
  const name = choices.maps.find((candidate) => candidate.id === map)?.name ?? map;
  return `${name} › ${object}`;
}

function QuestEditor({
  quest,
  data,
  onSaved,
  onDeleted,
  onBack,
}: {
  quest: QuestAdmin | undefined;
  data: QuestsAdmin;
  onSaved: (list: QuestsAdmin, id: string) => void;
  onDeleted: (list: QuestsAdmin) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const call = useAdminCall();
  const stateLabel = useQuestStateLabel();
  const errorText = useErrorText({
    validation_failed: t("admin.world.quests.errors.validation"),
    quest_limit: t("admin.world.quests.errors.limit"),
    quest_object_not_found: t("admin.world.quests.errors.objectNotFound"),
    quest_collectible_taken: t("admin.world.quests.errors.collectibleTaken"),
    quest_dialogue_not_found: t("admin.world.quests.errors.dialogueNotFound"),
    quest_invalid: t("admin.world.quests.errors.invalid"),
  });
  const [draft, setDraft] = useState<Draft>(() => draftOf(quest));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const { choices } = data;

  const change = (next: (current: Draft) => Draft) => {
    setDraft(next);
    setSaved(false);
  };

  // The objects of the active world, and the ones the stored quest names that the world does not have.
  const existing = useMemo(() => {
    const npcs = new Map<string, string>();
    const collectibles = new Map<string, string>();
    for (const map of choices.maps) {
      for (const npc of map.npcs)
        npcs.set(keyOf(map.id, npc.name), objectLabel(choices, map.id, npc.name));
      for (const item of map.collectibles) {
        collectibles.set(
          keyOf(map.id, item.name),
          // The set by its title, as the admin named it (MAP-40).
          `${objectLabel(choices, map.id, item.name)} (${item.setLabel})`,
        );
      }
    }
    return { talk: npcs, collect: collectibles };
  }, [choices]);
  const missingLabel = (key: string) =>
    t("admin.world.quests.missingOption", {
      object: objectLabel(choices, split(key).map, split(key).object),
    });
  const isMissing = (kind: "talk" | "collect", key: string) =>
    key !== "" && !existing[kind].has(key);
  const npcMissing = (key: string) => isMissing("talk", key);
  // The NPCs whose normal action is a dialogue: they show one at every row without an entry of their own (Q4).
  const dialogueNpcs = useMemo(
    () =>
      new Set(
        choices.maps.flatMap((map) =>
          map.npcs.filter((npc) => npc.dialogue).map((npc) => keyOf(map.id, npc.name)),
        ),
      ),
    [choices],
  );

  // A collectible is in one stage of one quest at most: those of other quests and of other tasks are not offered.
  const takenElsewhere = useMemo(
    () =>
      new Set(
        data.quests
          .filter((other) => other.id !== quest?.id)
          .flatMap((other) => other.stages.flatMap((stage) => stage.tasks))
          .filter((task) => task.kind === "collect")
          .map((task) => keyOf(task.map, task.object)),
      ),
    [data.quests, quest?.id],
  );
  const usedHere = draft.stages
    .flatMap((stage) => stage.tasks)
    .filter((task) => task.kind === "collect")
    .map((task) => task.object);

  const rows = rowsOf(draft);
  const rowLabel = (row: RowKey) => {
    const names = draft.stages.map((stage) => stage.name);
    if (row === "start") return stateLabel(0, names);
    if (row === "done") return stateLabel(names.length + 1, names);
    return stateLabel(draft.stages.findIndex((stage) => stage.key === row) + 1, names);
  };
  const dialogueName = (id: string) =>
    choices.dialogues.find((dialogue) => dialogue.id === id)?.npcName ?? id;

  function updateStage(key: number, next: (stage: StageDraft) => StageDraft) {
    change((current) => ({
      ...current,
      stages: current.stages.map((stage) => (stage.key === key ? next(stage) : stage)),
    }));
  }

  function moveStage(index: number, by: -1 | 1) {
    change((current) => {
      const stages = [...current.stages];
      const [stage] = stages.splice(index, 1);
      if (stage !== undefined) stages.splice(index + by, 0, stage);
      return { ...current, stages };
    });
  }

  async function save(form: SubmitEvent<HTMLFormElement>) {
    form.preventDefault();
    setError(undefined);
    setSaved(false);
    const unpicked =
      draft.start === "" ||
      draft.stages.some((stage) => stage.tasks.some((task) => task.object === ""));
    if (unpicked) {
      setError(t("admin.world.quests.errors.unpicked"));
      return;
    }
    setBusy(true);
    const request = requestOf(draft);
    const result =
      quest === undefined
        ? await call("POST", PATH, request)
        : await call("PUT", `${PATH}/${quest.id}`, request);
    setBusy(false);
    const parsed = questsAdminSchema.safeParse(result.body);
    if (!result.ok || !parsed.success) {
      setError(errorText(result.errorCode));
      return;
    }
    const id = quest?.id ?? (result.body as { id: string }).id;
    setSaved(true);
    onSaved(parsed.data, id);
  }

  async function remove() {
    if (quest === undefined) return;
    setBusy(true);
    setError(undefined);
    const result = await call("DELETE", `${PATH}/${quest.id}`);
    setBusy(false);
    const parsed = questsAdminSchema.safeParse(result.body);
    if (result.ok && parsed.success) onDeleted(parsed.data);
    else setError(errorText(result.errorCode));
  }

  const npcOptions = (selected: string) => (
    <>
      {npcMissing(selected) && <option value={selected}>{missingLabel(selected)}</option>}
      {[...existing.talk].map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </>
  );

  const taskRow = (stage: StageDraft, task: TaskDraft, stageNumber: number, index: number) => {
    const kinds = existing[task.kind];
    const offered = [...kinds].filter(
      ([key]) =>
        task.kind === "talk" ||
        key === task.object ||
        (!takenElsewhere.has(key) && !usedHere.includes(key)),
    );
    const missing = isMissing(task.kind, task.object);
    const name = t("admin.world.quests.taskOf", { stage: stageNumber, n: index + 1 });
    return (
      <li key={task.key} className="li">
        <select
          className="input"
          aria-label={t("admin.world.quests.kindOf", { name })}
          value={task.kind}
          onChange={(event) => {
            const kind = event.target.value === "talk" ? "talk" : "collect";
            updateStage(stage.key, (current) => ({
              ...current,
              tasks: current.tasks.map((other) =>
                other.key === task.key ? { ...other, kind, object: "" } : other,
              ),
            }));
          }}
        >
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind === "talk"
                ? t("admin.world.quests.kindTalk")
                : t("admin.world.quests.kindCollect")}
            </option>
          ))}
        </select>
        <select
          className="input"
          aria-label={t("admin.world.quests.objectOf", { name })}
          value={task.object}
          onChange={(event) => {
            const object = event.target.value;
            updateStage(stage.key, (current) => ({
              ...current,
              tasks: current.tasks.map((other) =>
                other.key === task.key ? { ...other, object } : other,
              ),
            }));
          }}
        >
          <option value="">{t("admin.world.quests.pickObject")}</option>
          {missing && <option value={task.object}>{missingLabel(task.object)}</option>}
          {offered.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn ghost sm"
          aria-label={t("admin.world.quests.removeTask", { name })}
          onClick={() => {
            updateStage(stage.key, (current) => ({
              ...current,
              tasks: current.tasks.filter((other) => other.key !== task.key),
            }));
          }}
        >
          {t("admin.world.quests.remove")}
        </button>
        {missing && (
          <>
            <span className="tag warn">{t("admin.world.quests.missing")}</span>
            <span className="hint">{t("admin.world.quests.missingHint")}</span>
          </>
        )}
        {task.kind === "talk" && noDialogue(stage.key, task.object) && (
          <>
            <span className="tag warn">{t("admin.world.quests.noDialogue")}</span>
            <span className="hint">{t("admin.world.quests.noDialogueHint")}</span>
          </>
        )}
      </li>
    );
  };

  const cellOf = (row: RowKey, npc: string) => draft.cells[`${String(row)}|${npc}`] ?? "";
  /**
   * Whether an NPC shows a dialogue at a row (Q4): the nearest entry at or before the row decides, a dialogue shows and
   * "normale Aktion" stops at the NPC's own action; without an entry the NPC's own action holds (decisions 12, 17).
   */
  const showsDialogue = (row: RowKey, npc: string) => {
    const order: RowKey[] = [
      ...(draft.start === null ? [] : (["start"] as const)),
      ...draft.stages.map((stage) => stage.key),
    ];
    for (let index = order.indexOf(row); index >= 0; index -= 1) {
      const at = order[index];
      const cell = at === undefined ? "" : cellOf(at, npc);
      if (cell === NORMAL) break;
      if (cell !== "") return true;
    }
    return dialogueNpcs.has(npc);
  };
  /** A talk to this NPC at this row is never recorded: the game records a talk only when its dialogue opens (decision 5). */
  const noDialogue = (row: RowKey, key: string) =>
    existing.talk.has(key) && !showsDialogue(row, key);
  /** The entry that holds at a row without one: the last entry of a row before it, for the hint "gilt weiter". */
  const heldBefore = (rowIndex: number, npc: string) => {
    for (let index = rowIndex - 1; index >= 0; index -= 1) {
      const row = rows[index];
      const cell = row === undefined ? "" : cellOf(row, npc);
      if (cell !== "") return cell;
    }
    return "";
  };
  const entryLabel = (cell: string) =>
    cell === NORMAL ? t("admin.world.quests.normalAction") : dialogueName(cell);

  return (
    <form className="stack" onSubmit={(form) => void save(form)}>
      <button type="button" className="btn ghost sm" onClick={onBack}>
        {t("admin.world.quests.back")}
      </button>
      <div className="row">
        <h2 className="h2 grow">
          {quest === undefined ? t("admin.world.quests.newTitle") : quest.title}
        </h2>
        {quest !== undefined && (
          <span className="hint">
            {t("admin.world.quests.completed", { count: quest.completed })}
          </span>
        )}
      </div>
      <div className="card">
        <label className="field">
          <span>{t("admin.world.quests.titleLabel")}</span>
          <input
            className="input"
            value={draft.title}
            maxLength={QUEST_LIMITS.title}
            required
            placeholder={t("admin.world.quests.titlePlaceholder")}
            onChange={(event) => {
              const title = event.target.value;
              change((current) => ({ ...current, title }));
            }}
          />
          <small className="hint">{t("admin.world.quests.titleHint")}</small>
        </label>
        <label className="field">
          <span>{t("admin.world.quests.startHintLabel")}</span>
          <textarea
            className="input"
            rows={2}
            value={draft.startHint}
            aria-label={t("admin.world.quests.startHintLabel")}
            maxLength={QUEST_LIMITS.startHint}
            placeholder={t("admin.world.quests.startHintPlaceholder")}
            onChange={(event) => {
              const startHint = event.target.value;
              change((current) => ({ ...current, startHint }));
            }}
          />
          <small className="hint">{t("admin.world.quests.startHintHelp")}</small>
        </label>
      </div>

      <div className="card" role="group" aria-labelledby="quest-start">
        <span id="quest-start" className="eyebrow">
          {t("admin.world.quests.start")}
        </span>
        <div className="chips">
          <button
            type="button"
            className="chip"
            aria-pressed={draft.start === null}
            onClick={() => {
              change((current) => ({ ...current, start: null }));
            }}
          >
            {t("admin.world.quests.startNone")}
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={draft.start !== null}
            onClick={() => {
              change((current) => ({ ...current, start: current.start ?? "" }));
            }}
          >
            {t("admin.world.quests.startWithTalk")}
          </button>
        </div>
        {draft.start === null ? (
          <span className="hint">{t("admin.world.quests.startNoneHint")}</span>
        ) : (
          <>
            <span className="hint">{t("admin.world.quests.startTalkHint")}</span>
            <label className="field">
              <span>{t("admin.world.quests.startNpc")}</span>
              <select
                className="input"
                value={draft.start}
                onChange={(event) => {
                  const start = event.target.value;
                  change((current) => ({ ...current, start }));
                }}
              >
                <option value="">{t("admin.world.quests.pickObject")}</option>
                {npcOptions(draft.start)}
              </select>
            </label>
            {npcMissing(draft.start) && (
              <span className="tag warn">{t("admin.world.quests.missing")}</span>
            )}
            {noDialogue(START_ROW, draft.start) && (
              <>
                <span className="tag warn">{t("admin.world.quests.noDialogue")}</span>
                <span className="hint">{t("admin.world.quests.noDialogueHint")}</span>
              </>
            )}
          </>
        )}
      </div>

      <div className="card" role="group" aria-labelledby="quest-icon">
        <span id="quest-icon" className="eyebrow">
          {t("admin.world.quests.iconTitle")}
        </span>
        <DiscoveryIconField
          icon={quest?.icon ?? null}
          path={`${PATH}/${quest?.id ?? ""}/icon`}
          parser={questsAdminSchema}
          onChanged={(list) => {
            if (quest !== undefined) onSaved(list, quest.id);
          }}
          inputLabel={t("admin.world.quests.iconInput")}
          disabled={quest === undefined}
        >
          <span className="hint">
            {quest === undefined
              ? t("admin.world.quests.iconSaveFirst")
              : t("admin.world.quests.iconHint")}
          </span>
        </DiscoveryIconField>
      </div>

      <div className="card">
        <span className="eyebrow">
          {t("admin.world.quests.stagesTitle", {
            count: draft.stages.length,
            max: QUEST_LIMITS.stages,
          })}
        </span>
        <span className="hint">{t("admin.world.quests.stagesHint")}</span>
        {draft.stages.length === 0 ? (
          <p className="hint">{t("admin.world.quests.noStages")}</p>
        ) : (
          <div className="stack">
            {draft.stages.map((stage, index) => (
              <div
                key={stage.key}
                className="card flat"
                role="group"
                aria-label={t("admin.world.quests.stageN", { n: index + 1 })}
              >
                <span className="eyebrow">{t("admin.world.quests.stageN", { n: index + 1 })}</span>
                <input
                  className="input"
                  value={stage.name}
                  maxLength={QUEST_LIMITS.stageName}
                  placeholder={t("admin.world.quests.stageNamePlaceholder")}
                  aria-label={t("admin.world.quests.stageName", { n: index + 1 })}
                  onChange={(event) => {
                    const name = event.target.value;
                    updateStage(stage.key, (current) => ({ ...current, name }));
                  }}
                />
                <div className="row">
                  <button
                    type="button"
                    className="btn ghost sm"
                    aria-label={t("admin.world.quests.stageUp", { n: index + 1 })}
                    disabled={index === 0}
                    onClick={() => {
                      moveStage(index, -1);
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    aria-label={t("admin.world.quests.stageDown", { n: index + 1 })}
                    disabled={index === draft.stages.length - 1}
                    onClick={() => {
                      moveStage(index, 1);
                    }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    aria-label={t("admin.world.quests.removeStage", { n: index + 1 })}
                    onClick={() => {
                      change((current) => ({
                        ...current,
                        stages: current.stages.filter((other) => other.key !== stage.key),
                      }));
                    }}
                  >
                    {t("admin.world.quests.delete")}
                  </button>
                </div>
                {stage.tasks.length > 0 && (
                  <ul className="list">
                    {stage.tasks.map((task, taskIndex) =>
                      taskRow(stage, task, index + 1, taskIndex),
                    )}
                  </ul>
                )}
                <button
                  type="button"
                  className="btn ghost sm"
                  disabled={stage.tasks.length >= QUEST_LIMITS.tasks}
                  onClick={() => {
                    updateStage(stage.key, (current) => ({
                      ...current,
                      tasks: [...current.tasks, { key: newKey(), kind: "collect", object: "" }],
                    }));
                  }}
                >
                  {t("admin.world.quests.addTask")}
                </button>
                <span className="hint">
                  {t("admin.world.quests.tasksHint", {
                    count: stage.tasks.length,
                    max: QUEST_LIMITS.tasks,
                  })}
                </span>
                {/* The hint for guests, under the tasks (QST-08, mock «Quests»). */}
                <label className="field">
                  <span>{t("admin.world.quests.stageHint")}</span>
                  <textarea
                    className="input"
                    rows={2}
                    value={stage.hint}
                    maxLength={QUEST_LIMITS.hint}
                    placeholder={t("admin.world.quests.stageHintPlaceholder")}
                    aria-label={t("admin.world.quests.stageHintLabel", { n: index + 1 })}
                    onChange={(event) => {
                      const hint = event.target.value;
                      updateStage(stage.key, (current) => ({ ...current, hint }));
                    }}
                  />
                  <span className="hint">
                    {t("admin.world.quests.stageHintHelp", { max: QUEST_LIMITS.hint })}
                  </span>
                </label>
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          className="btn ghost sm"
          disabled={draft.stages.length >= QUEST_LIMITS.stages}
          onClick={() => {
            change((current) => ({
              ...current,
              stages: [
                ...current.stages,
                {
                  key: newKey(),
                  name: "",
                  hint: "",
                  tasks: [{ key: newKey(), kind: "collect", object: "" }],
                },
              ],
            }));
          }}
        >
          {t("admin.world.quests.addStage")}
        </button>
      </div>

      <div className="card">
        <span className="eyebrow">{t("admin.world.quests.dialoguesTitle")}</span>
        {rows.length === 0 ? (
          <span className="hint">
            {t(
              draft.start === null
                ? "admin.world.quests.dialoguesLater"
                : "admin.world.quests.dialoguesLaterStart",
            )}
          </span>
        ) : (
          <>
            <span className="hint">{t("admin.world.quests.dialoguesHint")}</span>
            <div className="scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("admin.world.quests.stateColumn")}</th>
                    {draft.columns.map((npc) => (
                      <th key={npc}>
                        {existing.talk.get(npc) ?? missingLabel(npc)}{" "}
                        <button
                          type="button"
                          className="btn ghost sm"
                          aria-label={t("admin.world.quests.removeColumn", {
                            object: existing.talk.get(npc) ?? npc,
                          })}
                          onClick={() => {
                            change((current) => ({
                              ...current,
                              columns: current.columns.filter((other) => other !== npc),
                            }));
                          }}
                        >
                          ×
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={String(row)}>
                      <td>
                        <b>{rowLabel(row)}</b>
                      </td>
                      {draft.columns.map((npc) => {
                        const cell = cellOf(row, npc);
                        const held = cell === "" ? heldBefore(rowIndex, npc) : "";
                        return (
                          <td key={npc}>
                            <select
                              className="input"
                              aria-label={t("admin.world.quests.entryOf", {
                                state: rowLabel(row),
                                object: existing.talk.get(npc) ?? npc,
                              })}
                              value={cell}
                              onChange={(event) => {
                                const value = event.target.value;
                                change((current) => ({
                                  ...current,
                                  cells: { ...current.cells, [`${String(row)}|${npc}`]: value },
                                }));
                              }}
                            >
                              <option value="">{t("admin.world.quests.noEntry")}</option>
                              <option value={NORMAL}>
                                {t("admin.world.quests.normalActionOption")}
                              </option>
                              {cell !== "" &&
                                cell !== NORMAL &&
                                !choices.dialogues.some((d) => d.id === cell) && (
                                  <option value={cell}>{cell}</option>
                                )}
                              {choices.dialogues.map((dialogue) => (
                                <option key={dialogue.id} value={dialogue.id}>
                                  {dialogue.npcName} ({dialogue.id})
                                </option>
                              ))}
                            </select>
                            {held !== "" && (
                              <span className="hint">
                                {t("admin.world.quests.holds", { entry: entryLabel(held) })}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {draft.columns.length === 0 && (
              <span className="hint">{t("admin.world.quests.noColumns")}</span>
            )}
            <select
              className="input auto"
              aria-label={t("admin.world.quests.addColumn")}
              value=""
              disabled={draft.columns.length >= QUEST_LIMITS.npcs}
              onChange={(event) => {
                const npc = event.target.value;
                if (npc === "") return;
                change((current) => ({ ...current, columns: [...current.columns, npc] }));
              }}
            >
              <option value="">{t("admin.world.quests.addColumn")}</option>
              {[...existing.talk]
                .filter(([key]) => !draft.columns.includes(key))
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
            </select>
            {draft.columns.length >= QUEST_LIMITS.npcs && (
              <span className="hint">
                {t("admin.world.quests.columnsLimit", {
                  count: draft.columns.length,
                  max: QUEST_LIMITS.npcs,
                })}
              </span>
            )}
          </>
        )}
      </div>

      {quest !== undefined && (
        <QuestGuestsCard
          id={quest.id}
          names={quest.stages.map((stage) => stage.name)}
          onReset={onSaved}
        />
      )}

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="hint">
          {t("admin.world.quests.saved")}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn" disabled={busy}>
          {quest === undefined ? t("admin.world.quests.create") : t("admin.world.quests.save")}
        </button>
        <span className="grow" />
        {quest !== undefined && (
          <HoldButton className="btn ghost sm" disabled={busy} onConfirm={() => void remove()}>
            {t("admin.world.quests.deleteQuest")}
          </HoldButton>
        )}
      </div>
      <span className="hint">
        {quest === undefined ? t("admin.world.quests.newHint") : t("admin.world.quests.editHint")}
      </span>
    </form>
  );
}

/** The guests with progress in the quest, each with a hold-button that resets the quest for them (QST-07). */
function QuestGuestsCard({
  id,
  names,
  onReset,
}: {
  id: string;
  names: (string | null)[];
  onReset: (list: QuestsAdmin, id: string) => void;
}) {
  const { t } = useTranslation();
  const call = useAdminCall();
  const errorText = useErrorText();
  const stateLabel = useQuestStateLabel();
  const path = `${PATH}/${encodeURIComponent(id)}/guests`;
  const { data, replace } = useAdminData(path, questGuestsSchema);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  // Shown while a guest has progress, and after a reset also when none is left, so that its confirmation stays.
  if (!data || (data.guests.length === 0 && !done)) return null;

  async function reset(userId: number) {
    setBusy(true);
    setError(undefined);
    setDone(false);
    const result = await call("DELETE", `${path}/${String(userId)}`);
    const parsed = questGuestsSchema.safeParse(result.body);
    if (result.ok && parsed.success) {
      replace(parsed.data);
      setDone(true);
      // The completion count of the quest may have changed: load the list again.
      const list = questsAdminSchema.safeParse((await apiRequest("GET", PATH)).body);
      if (list.success) onReset(list.data, id);
    } else {
      setError(errorText(result.errorCode));
    }
    setBusy(false);
  }

  return (
    <>
      <section className="card tight" aria-labelledby="quest-guests-title">
        <div className="row tight-head">
          <b id="quest-guests-title" className="grow">
            {t("admin.world.quests.guestsTitle", { count: data.guests.length })}
          </b>
          <span className="hint">{t("admin.world.quests.guestsInfo")}</span>
        </div>
        {data.guests.length === 0 ? (
          <p className="hint tight-foot">{t("admin.world.quests.noGuests")}</p>
        ) : (
          <div className="scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("admin.world.quests.guest")}</th>
                  <th>{t("admin.world.quests.state")}</th>
                  <th>
                    <span className="visually-hidden">{t("admin.world.quests.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.guests.map((guest) => (
                  <tr key={guest.userId}>
                    <td>
                      <b>{guest.displayName}</b>
                    </td>
                    <td>
                      {guest.complete ? (
                        <span className="tag ok">{stateLabel(names.length + 1, names)}</span>
                      ) : (
                        stateLabel(guest.stage, names)
                      )}
                    </td>
                    <td>
                      <HoldButton
                        className="btn ghost sm"
                        disabled={busy}
                        onConfirm={() => void reset(guest.userId)}
                      >
                        {t("admin.world.quests.reset")}
                      </HoldButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {error && (
          <p role="alert" className="error tight-foot">
            {error}
          </p>
        )}
        {done && (
          <p role="status" className="hint tight-foot">
            {t("admin.world.quests.resetDone")}
          </p>
        )}
      </section>
      <span className="hint">{t("admin.world.quests.resetHint")}</span>
    </>
  );
}
