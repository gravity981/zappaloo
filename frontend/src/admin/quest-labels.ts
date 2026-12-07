// The names of a guest's states in a quest as the admin reads them (QST-04, UX mock `admin-world`, quest editor): 0 is
// "nicht begonnen", 1 … n a stage by its name ("Stufe n" without one), n + 1 "abgeschlossen".
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

/** The label of state `stage` of a quest with `names.length` stages. */
export function useQuestStateLabel(): (stage: number, names: readonly (string | null)[]) => string {
  const { t } = useTranslation();
  return useCallback(
    (stage, names) => {
      if (stage === 0) return t("admin.world.quests.notStarted");
      if (stage > names.length) return t("admin.world.quests.complete");
      const name = names[stage - 1];
      return name !== null && name !== undefined && name !== ""
        ? name
        : t("admin.world.quests.stageN", { n: stage });
    },
    [t],
  );
}
