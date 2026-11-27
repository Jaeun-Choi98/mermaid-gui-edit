import { useMemo } from "react";
import { deleteTimelineItem, parseTimeline, setTimelineItem } from "../../utils/models/timeline";
import type { TimelineItemKind } from "../../utils/models/timeline";
import { TIMELINE_GUIDES } from "../palette/guides";
import { ApplyField, DeleteSection, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

const DELETE_MESSAGE: Record<TimelineItemKind, (text: string) => string> = {
  section: (t) => `"${t}" 구간 제목을 삭제합니다. 구간 안의 시점과 사건은 남습니다.`,
  period: (t) => `"${t}" 시점과 그 사건을 삭제합니다.`,
  event: (t) => `"${t}" 사건을 삭제합니다.`,
};

export function TimelineInspector({ code, selection, onChange, onDelete }: InspectorProps) {
  const model = useMemo(() => parseTimeline(code), [code]);
  if (selection.kind !== "item") return <NotFound />;
  const item = model.items[selection.index];
  if (!item) return <NotFound />;
  const guide = TIMELINE_GUIDES[item.kind];
  return (
    <div className={styles.palette}>
      <InspectorTitle kind={guide.name} name={item.text} />
      <p className="muted">{guide.meaning}</p>
      <ApplyField label={guide.name} value={item.text} required onApply={(v) => onChange(setTimelineItem(code, item, v))} />
      <DeleteSection message={DELETE_MESSAGE[item.kind](item.text)} next={deleteTimelineItem(code, item)} onDelete={onDelete} />
    </div>
  );
}
