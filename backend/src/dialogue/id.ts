// The id of a dialogue is made from the figure's name when it is created (CNT-09, CNT-12): the admin can enter another one. It is the
// `contentId` that Tiled presets name, so it is readable (`pfarrer-keller`) and never changes afterwards.
import { DIALOGUE_LIMITS, dialogueSlug } from "@zappaloo/shared";

export { dialogueSlug };

/** The id for a new dialogue: the slug of its name, with `-2`, `-3`, … when it is taken; `dialog` for a name without letters. */
export function newDialogueId(name: string, taken: (id: string) => boolean): string {
  const base = dialogueSlug(name) || "dialog";
  if (!taken(base)) return base;
  for (let number = 2; ; number++) {
    const suffix = `-${String(number)}`;
    const candidate = `${base.slice(0, DIALOGUE_LIMITS.id - suffix.length).replace(/-+$/, "")}${suffix}`;
    if (!taken(candidate)) return candidate;
  }
}
