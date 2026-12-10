import { useMemo } from "react";
import { activeCountBefore, deleteParticipant, deleteSeqLine, parseSequence, setMessage, setNote, setParticipant } from "../../utils/models/sequence";
import { SEQ_ACTIVATIONS, SEQ_MESSAGES, SEQ_NOTE_POSITIONS, SEQ_PARTICIPANTS } from "../palette/guides";
import { OptionGroup } from "../palette/OptionGroup";
import { ApplyField, ConnectButton, DeleteSection, Field, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

function participantDeleteMessage(id: string, messages: number): string {
  return `"${id}" 참여자를 삭제합니다.${messages ? ` 주고받는 메시지 ${messages}개도 함께 삭제됩니다.` : ""}`;
}

export function SequenceInspector({ code, selection, onChange, onStartConnect, onDelete }: InspectorProps) {
  const model = useMemo(() => parseSequence(code), [code]);

  if (selection.kind === "node") {
    const p = model.participants.get(selection.id);
    if (!p) return <NotFound />;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="참여자" name={p.id} />
        <Field label="종류">
          <OptionGroup label="참여자 종류" options={SEQ_PARTICIPANTS} value={p.type} onChange={(t) => onChange(setParticipant(code, p, t, p.alias))} />
        </Field>
        <ApplyField label="표시 이름" value={p.alias} placeholder="비우면 ID 표시" onApply={(v) => onChange(setParticipant(code, p, p.type, v))} />
        <ConnectButton onClick={onStartConnect}>메시지 연결하기</ConnectButton>
        <DeleteSection
          message={participantDeleteMessage(p.id, model.messages.filter((x) => x.from === p.id || x.to === p.id).length)}
          next={deleteParticipant(code, model, p.id)}
          onDelete={onDelete}
        />
      </div>
    );
  }

  if (selection.kind === "edge") {
    const m = model.messages[selection.index];
    if (!m) return <NotFound />;
    // 보내는 쪽이 활성화되어 있어야 "-"(보내는 쪽 비활성화)를 쓸 수 있다.
    const senderActive = activeCountBefore(code, m.line.index, m.from) > 0;
    const arrowKey = SEQ_MESSAGES.find((x) => x.arrow === m.arrow)?.key ?? null;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="메시지" name={`${m.from} → ${m.to}`} />
        <Field label="메시지 종류">
          <OptionGroup
            label="메시지 종류"
            grid
            options={SEQ_MESSAGES}
            value={arrowKey}
            onChange={(key) => onChange(setMessage(code, m, SEQ_MESSAGES.find((x) => x.key === key)?.arrow ?? m.arrow, m.activation, m.text))}
            renderOption={(o) => (
              <>
                <span className={styles.mono}>{o.arrow}</span>
                <span>{o.name}</span>
              </>
            )}
          />
        </Field>
        <Field label="활성화">
          <OptionGroup
            label="활성화"
            options={SEQ_ACTIVATIONS}
            value={m.activation}
            disabledKeys={senderActive ? [] : ["-"]}
            onChange={(a) => onChange(setMessage(code, m, m.arrow, a, m.text))}
          />
          {!senderActive && m.activation !== "-" && (
            <span className={styles.hint}>{`${m.from}이(가) 이 메시지 전에 활성화되어 있지 않아 비활성화를 고를 수 없습니다.`}</span>
          )}
        </Field>
        <ApplyField label="내용" value={m.text} onApply={(v) => onChange(setMessage(code, m, m.arrow, m.activation, v))} />
        <DeleteSection message={`"${m.from} → ${m.to}" 메시지를 삭제합니다.`} next={deleteSeqLine(code, m.line)} onDelete={onDelete} />
      </div>
    );
  }

  if (selection.kind === "note") {
    const n = model.notes[selection.index];
    if (!n) return <NotFound />;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="노트" name={n.targets} />
        <Field label="위치">
          <OptionGroup label="노트 위치" options={SEQ_NOTE_POSITIONS} value={n.position} onChange={(pos) => onChange(setNote(code, n, pos, n.text))} />
        </Field>
        <ApplyField label="내용" value={n.text} onApply={(v) => onChange(setNote(code, n, n.position, v))} />
        <DeleteSection message="노트를 삭제합니다." next={deleteSeqLine(code, n.line)} onDelete={onDelete} />
      </div>
    );
  }
  return <NotFound />;
}
