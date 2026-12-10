import { useMemo } from "react";
import { deleteGitBranch, deleteGitCommit, GIT_BRANCH_PATTERN, parseGitGraph, renameGitBranch, renameGitMain, setGitCommit } from "../../utils/models/gitgraph";
import type { GitCommit } from "../../utils/models/gitgraph";
import { GIT_COMMIT_TYPES, GIT_GUIDES } from "../palette/guides";
import { OptionGroup } from "../palette/OptionGroup";
import { ApplyField, DeleteSection, Field, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

const KIND_NAME: Record<GitCommit["kind"], string> = {
  commit: "커밋",
  merge: "병합 커밋",
  "cherry-pick": "체리픽 커밋",
};

function commitName(c: GitCommit): string {
  if (c.kind === "merge") return `${c.target} → ${c.branch}`;
  if (c.kind === "cherry-pick") return `${c.target} → ${c.branch}`;
  return c.id || "(자동 id)";
}

/** 지운 뒤 함께 없어지는 병합 개수 (지우는 요소 자신 제외) */
function extraMerges(before: string, after: string | null, self: number): number {
  if (after === null) return 0;
  const count = (c: string) => parseGitGraph(c).commits.filter((x) => x.kind === "merge").length;
  return Math.max(0, count(before) - count(after) - self);
}

export function GitGraphInspector({ code, selection, onChange, onDelete }: InspectorProps) {
  const model = useMemo(() => parseGitGraph(code), [code]);

  if (selection.kind === "node") {
    const b = model.branches.get(selection.id);
    if (!b) return <NotFound />;
    const isMain = b.name === model.main;
    const count = model.commits.filter((c) => c.branch === b.name).length;
    const branchNext = isMain ? null : deleteGitBranch(code, model, b.name);
    const ownMerges = model.commits.filter((x) => x.kind === "merge" && (x.target === b.name || x.branch === b.name)).length;
    const branchExtra = extraMerges(code, branchNext, ownMerges);
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="브랜치" name={b.name} />
        <p className="muted">{b.parent ? `${b.parent}에서 만든 브랜치 · 커밋 ${count}개` : `기본 브랜치 · 커밋 ${count}개`}</p>
        <ApplyField
          label="브랜치 이름"
          value={b.name}
          required
          validate={(v) => {
            const name = v.trim();
            if (!GIT_BRANCH_PATTERN.test(name)) return "브랜치 이름에는 공백, 따옴표, 콜론을 쓸 수 없습니다.";
            if (name !== b.name && model.branches.has(name)) return "이미 있는 브랜치입니다.";
            return "";
          }}
          onApply={(v) => {
            const name = v.trim();
            onChange(isMain ? renameGitMain(code, model, name) : renameGitBranch(code, b.name, name), { kind: "node", id: name });
          }}
        />
        {isMain ? (
          <p className="muted">기본 브랜치는 삭제할 수 없습니다. 이름을 바꾸면 코드 맨 위의 mainBranchName 설정도 함께 바뀝니다.</p>
        ) : (
          <>
            <DeleteSection
              message={`"${b.name}" 브랜치를 삭제합니다. 이 브랜치의 커밋 ${count}개와 이 브랜치를 합치는 병합도 함께 삭제됩니다.${branchExtra ? ` 합칠 새 커밋이 없어지는 다른 병합 ${branchExtra}개도 삭제됩니다.` : ""}`}
              next={branchNext}
              unsupported="이 브랜치에서 만든 브랜치나 체리픽이 있어서 코드에서 직접 삭제해 주세요."
              onDelete={onDelete}
            />
          </>
        )}
      </div>
    );
  }

  if (selection.kind !== "item") return <NotFound />;
  const c = model.commits[selection.index];
  if (!c) return <NotFound />;
  const next = deleteGitCommit(code, model, c);
  const extra = extraMerges(code, next, c.kind === "merge" ? 1 : 0);
  const usedIds = new Set(model.commits.filter((o) => o !== c).map((o) => o.id).filter(Boolean));
  const apply = (patch: Partial<{ id: string; type: GitCommit["type"]; tag: string }>) => {
    const v = { id: c.id, type: c.type, tag: c.tag, ...patch };
    onChange(setGitCommit(code, model, c, v.id, v.type, v.tag));
  };

  return (
    <div className={styles.palette}>
      <InspectorTitle kind={KIND_NAME[c.kind]} name={commitName(c)} />
      <p className="muted">브랜치: {c.branch}</p>
      {c.kind !== "cherry-pick" && (
        <>
          <ApplyField
            label="id"
            value={c.id}
            placeholder="비우면 자동"
            validate={(v) => (v.trim() && usedIds.has(v.trim()) ? "이미 있는 커밋 id입니다." : "")}
            onApply={(v) => apply({ id: v })}
          />
          <Field label="종류">
            <OptionGroup label="커밋 종류" options={GIT_COMMIT_TYPES} value={c.type} onChange={(t) => apply({ type: t })} />
          </Field>
        </>
      )}
      <ApplyField label={GIT_GUIDES.tag.name} value={c.tag} placeholder="비우면 태그 없음" onApply={(v) => apply({ tag: v })} />
      <DeleteSection
        message={`${KIND_NAME[c.kind]}을 삭제합니다: "${commitName(c)}".${extra ? ` 합칠 새 커밋이 없어지는 병합 ${extra}개도 함께 삭제됩니다.` : ""}`}
        next={next}
        unsupported="다른 곳에서 체리픽하는 커밋이라 코드에서 직접 삭제해 주세요."
        onDelete={onDelete}
      />
    </div>
  );
}
