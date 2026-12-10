import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { deleteEntity, deleteRelation, parseErd, setEntity, setRelation } from "../../utils/models/erd";
import type { ErdEntity, ErdModel } from "../../utils/models/erd";
import { ID_PATTERN } from "../../utils/mermaidCode";
import { AttributeRows, invalidRows, newRow } from "../palette/AttributeRows";
import type { AttrRow } from "../palette/AttributeRows";
import { ERD_CARDINALITIES, ERD_LINES, ERD_PRESETS } from "../palette/guides";
import { OptionGroup } from "../palette/OptionGroup";
import { GuideTip, Tooltip } from "../Tooltip";
import { ApplyField, ConnectButton, DeleteSection, Field, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

function EntityForm({ code, model, entity, onChange }: { code: string; model: ErdModel; entity: ErdEntity; onChange: InspectorProps["onChange"] }) {
  const toRows = () => entity.attributes.map((a) => newRow(a.type, a.name, a.keys, a.comment));
  const [name, setName] = useState(entity.name);
  const [rows, setRows] = useState<AttrRow[]>(toRows);
  const [error, setError] = useState("");
  const snapshot = JSON.stringify([entity.name, entity.attributes]);

  // 코드가 바뀌어 엔티티 내용이 달라지면 폼을 다시 채운다.
  useEffect(() => {
    setName(entity.name);
    setRows(toRows());
    setError("");
  }, [snapshot]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!ID_PATTERN.test(n)) {
      setError("엔티티 이름은 영문자로 시작하고 영문, 숫자, _만 쓸 수 있습니다.");
      return;
    }
    if (n !== entity.name && model.entities.has(n)) {
      setError("이미 있는 엔티티 이름입니다.");
      return;
    }
    if (invalidRows(rows)) {
      setError("속성 타입과 이름은 공백 없이 영문자로 시작해야 합니다.");
      return;
    }
    setError("");
    onChange(
      setEntity(
        code,
        model,
        entity,
        n,
        rows.map((r) => ({ type: r.type.trim(), name: r.name.trim(), keys: r.keys, comment: r.comment })),
      ),
      // 이름을 바꿔도 같은 엔티티를 계속 선택해 둔다.
      { kind: "node", id: n },
    );
  };

  return (
    <form className={styles.section} onSubmit={submit}>
      <label className={styles.field}>
        <span>
          엔티티 이름<span className={styles.required}>*</span>
        </span>
        <input value={name} required onChange={(e) => setName(e.target.value)} />
      </label>
      <div className={styles.field}>속성 (타입, 이름, 키)</div>
      <AttributeRows rows={rows} onChange={setRows} />
      {error && <div className={styles.error}>{error}</div>}
      <div className={styles.actions}>
        <button type="button" className="btn" onClick={() => setRows((rs) => [...rs, newRow()])}>
          속성 추가
        </button>
        <button type="submit" className="btn">
          적용
        </button>
      </div>
    </form>
  );
}

function entityDeleteMessage(name: string, relations: number): string {
  return `"${name}" 엔티티를 삭제합니다.${relations ? ` 이 엔티티의 관계 ${relations}개도 함께 삭제됩니다.` : ""}`;
}

export function ErdInspector({ code, selection, onChange, onStartConnect, onDelete }: InspectorProps) {
  const model = useMemo(() => parseErd(code), [code]);

  if (selection.kind === "node") {
    const entity = model.entities.get(selection.id);
    if (!entity) return <NotFound />;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="엔티티" name={entity.name} />
        <EntityForm key={entity.name} code={code} model={model} entity={entity} onChange={onChange} />
        <ConnectButton onClick={onStartConnect}>관계 연결하기</ConnectButton>
        <DeleteSection
          message={entityDeleteMessage(entity.name, model.relations.filter((r) => r.a === entity.name || r.b === entity.name).length)}
          next={deleteEntity(code, model, entity.name)}
          onDelete={onDelete}
        />
      </div>
    );
  }

  if (selection.kind === "edge") {
    const rel = model.relations[selection.index];
    if (!rel) return <NotFound />;
    const apply = (patch: Partial<{ left: string; right: string; lineKey: string; label: string }>) => {
      const v = { left: rel.left ?? "exactlyOne", right: rel.right ?? "zeroOrMore", lineKey: rel.lineKey, label: rel.label, ...patch };
      onChange(setRelation(code, rel, v.left, v.lineKey, v.right, v.label));
    };
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="관계" name={`${rel.a} – ${rel.b}`} />
        <Field label="자주 쓰는 관계">
          <div className={styles.optionRow}>
            {ERD_PRESETS.map((p) => (
              <Tooltip key={p.key} content={<GuideTip name={p.name} meaning={p.meaning} syntax={p.syntax} />}>
                <button
                  type="button"
                  className={rel.left === p.left && rel.right === p.right ? `${styles.option} ${styles.optionSelected}` : styles.option}
                  onClick={() => apply({ left: p.left, right: p.right })}
                >
                  {p.name}
                </button>
              </Tooltip>
            ))}
          </div>
        </Field>
        <Field label={`${rel.b} 하나당 ${rel.a}의 개수`}>
          <OptionGroup label="A쪽 개수" options={ERD_CARDINALITIES} value={rel.left} onChange={(k) => apply({ left: k })} />
        </Field>
        <Field label={`${rel.a} 하나당 ${rel.b}의 개수`}>
          <OptionGroup label="B쪽 개수" options={ERD_CARDINALITIES} value={rel.right} onChange={(k) => apply({ right: k })} />
        </Field>
        <Field label="관계선">
          <OptionGroup label="관계선" options={ERD_LINES} value={rel.lineKey} onChange={(k) => apply({ lineKey: k })} />
        </Field>
        <ApplyField label="관계 이름" value={rel.label} onApply={(v) => apply({ label: v })} />
        <DeleteSection message={`"${rel.a} – ${rel.b}" 관계를 삭제합니다. 양쪽 엔티티는 남습니다.`} next={deleteRelation(code, rel)} onDelete={onDelete} />
      </div>
    );
  }
  return <NotFound />;
}
