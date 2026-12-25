import type { ChoreographyProjectJson } from "../types/choreography";

/**
 * 複製直後の「元に戻す」用に、複製で増えたものだけを特定して取り除く。
 * 履歴全体の Undo と違い、トースト表示中に別の編集をしても
 * その編集を巻き戻さず、複製分だけを消せる。
 * 対象が既に無いときは project をそのまま返す（同一参照）。
 */

/** ダンサー複製で増えた印だけを、そのフォーメーションから取り除く。 */
export function removeDuplicatedDancers(
  project: ChoreographyProjectJson,
  formationId: string,
  cloneIds: readonly string[]
): ChoreographyProjectJson {
  if (cloneIds.length === 0) return project;
  const idSet = new Set(cloneIds);
  const formation = project.formations.find((f) => f.id === formationId);
  if (!formation || !formation.dancers.some((d) => idSet.has(d.id))) {
    return project;
  }
  return {
    ...project,
    formations: project.formations.map((f) => {
      if (f.id !== formationId) return f;
      const dancers = f.dancers.filter((d) => !idSet.has(d.id));
      return { ...f, dancers, confirmedDancerCount: dancers.length };
    }),
  };
}

/**
 * キュー複製で増えたキューを取り除く。
 * 複製キューのフォーメーションは、他キューが参照していなければ一緒に消す。
 * アクティブだった場合は複製元（fallbackCueId）のフォーメーションへ戻す。
 */
export function removeDuplicatedCue(
  project: ChoreographyProjectJson,
  newCueId: string,
  fallbackCueId?: string
): ChoreographyProjectJson {
  const target = project.cues.find((c) => c.id === newCueId);
  if (!target) return project;

  const cues = project.cues.filter((c) => c.id !== newCueId);
  const formationStillUsed = cues.some(
    (c) => c.formationId === target.formationId
  );
  const formations = formationStillUsed
    ? project.formations
    : project.formations.filter((f) => f.id !== target.formationId);

  let activeFormationId = project.activeFormationId;
  if (
    activeFormationId === target.formationId &&
    !formations.some((f) => f.id === activeFormationId)
  ) {
    const fallbackCue = fallbackCueId
      ? cues.find((c) => c.id === fallbackCueId)
      : undefined;
    activeFormationId =
      fallbackCue?.formationId ?? cues[0]?.formationId ?? formations[0]?.id ?? activeFormationId;
  }

  return { ...project, cues, formations, activeFormationId };
}
