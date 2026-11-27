import { useMemo } from "react";
import { parseTimeline, setTimelineItem } from "../../utils/models/timeline";
import { TIMELINE_GUIDES } from "../palette/guides";
import { ApplyField, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

export function TimelineInspector({ code, selection, onChange }: InspectorProps) {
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
    </div>
  );
}
