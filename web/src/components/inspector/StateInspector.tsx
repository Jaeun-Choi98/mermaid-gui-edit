import { useMemo } from "react";
import { parseState, setStateLabel, setTransitionLabel, START_END } from "../../utils/models/state";
import { STATE_KINDS, STATE_START_END } from "../palette/guides";
import { ApplyField, ConnectButton, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

export function StateInspector({ code, selection, onChange, onStartConnect }: InspectorProps) {
  const model = useMemo(() => parseState(code), [code]);

  if (selection.kind === "node") {
    if (selection.id === START_END) {
      return (
        <div className={styles.palette}>
          <InspectorTitle kind="시작 / 종료" name={selection.scope ? `${selection.scope} 안` : "최상위"} />
          <p className="muted">{STATE_START_END.meaning}</p>
          <ConnectButton onClick={onStartConnect}>전이 연결하기</ConnectButton>
        </div>
      );
    }
    const s = model.states.get(selection.id);
    if (!s) return <NotFound />;
    const kind = STATE_KINDS.find((k) => k.key === s.kind);
    const hasLabel = s.kind === "state" || s.kind === "composite";
    return (
      <div className={styles.palette}>
        <InspectorTitle kind={kind?.name ?? "상태"} name={s.id} />
        {kind && <p className="muted">{kind.meaning}</p>}
        {hasLabel && <ApplyField label="설명" value={s.label} placeholder="비우면 ID 표시" onApply={(v) => onChange(setStateLabel(code, s, v))} />}
        <ConnectButton onClick={onStartConnect}>전이 연결하기</ConnectButton>
      </div>
    );
  }

  if (selection.kind === "edge") {
    const t = model.transitions[selection.index];
    if (!t) return <NotFound />;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="전이" name={`${t.from} → ${t.to}`} />
        <ApplyField label="라벨 (이벤트/조건)" value={t.label} placeholder="비우면 라벨 없음" onApply={(v) => onChange(setTransitionLabel(code, t, v))} />
      </div>
    );
  }
  return <NotFound />;
}
