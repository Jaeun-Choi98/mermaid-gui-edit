import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  appendGitLine,
  cherryPickLine,
  commitLine,
  GIT_BRANCH_PATTERN,
  mergeLine,
  cherryPickProblemAt,
  mergeProblemAt,
  parseGitGraph,
  setGitDirection,
} from "../../utils/models/gitgraph";
import type { GitCommitType } from "../../utils/models/gitgraph";
import { GuideTip, Tooltip } from "../Tooltip";
import type { Guide } from "./guides";
import { GIT_COMMIT_TYPES, GIT_DIRECTIONS, GIT_GUIDES } from "./guides";
import { OptionGroup } from "./OptionGroup";
import type { PaletteProps } from "./types";
import styles from "./Palette.module.css";

function Title({ guide, children }: { guide: Guide; children: string }) {
  return (
    <div className={styles.sectionTitle}>
      <Tooltip content={<GuideTip {...guide} />}>
        <span tabIndex={0}>{children}</span>
      </Tooltip>
    </div>
  );
}

function AddButton({ disabled }: { disabled?: boolean }) {
  return (
    <button type="submit" className="btn" disabled={disabled}>
      추가
    </button>
  );
}

export function GitGraphPalette({ code, onReplaceCode }: PaletteProps) {
  const model = useMemo(() => parseGitGraph(code), [code]);
  const current = model.current;
  const others = [...model.branches.keys()].filter((b) => b !== current);
  const usedIds = new Set(model.commits.map((c) => c.id).filter(Boolean));
  // 코드 끝에 넣으므로 끝에서 가져올 수 있는 커밋만 (같은 브랜치, 현재 브랜치에 커밋 없음 등은 Mermaid 가 그리지 못함).
  const pickable = model.commits.filter((c) => c.kind === "commit" && c.id && !cherryPickProblemAt(code, c.id));
  const append = (line: string) => onReplaceCode(appendGitLine(code, line));

  // 커밋
  const [id, setId] = useState("");
  const [type, setType] = useState<GitCommitType>("NORMAL");
  const [tag, setTag] = useState("");
  const [cError, setCError] = useState("");
  const addCommit = (e: FormEvent) => {
    e.preventDefault();
    if (id.trim() && usedIds.has(id.trim())) {
      setCError("이미 있는 커밋 id입니다.");
      return;
    }
    append(commitLine(id, type, tag));
    setId("");
    setTag("");
    setType("NORMAL");
    setCError("");
  };

  // 브랜치 만들기
  const [branch, setBranch] = useState("");
  const [bError, setBError] = useState("");
  const addBranch = (e: FormEvent) => {
    e.preventDefault();
    const b = branch.trim();
    if (!GIT_BRANCH_PATTERN.test(b)) {
      setBError("브랜치 이름에는 공백, 따옴표, 콜론을 쓸 수 없습니다.");
      return;
    }
    if (model.branches.has(b)) {
      setBError("이미 있는 브랜치입니다.");
      return;
    }
    append(`branch ${b}`);
    setBranch("");
    setBError("");
  };

  // 브랜치 이동
  const [checkout, setCheckout] = useState("");
  const checkoutTarget = others.includes(checkout) ? checkout : (others[0] ?? "");
  const addCheckout = (e: FormEvent) => {
    e.preventDefault();
    if (checkoutTarget) append(`checkout ${checkoutTarget}`);
  };

  // 병합
  const [merge, setMerge] = useState("");
  const [mergeTag, setMergeTag] = useState("");
  // 코드 끝에 넣으므로 끝에서 병합할 수 있는지 본다 (새 커밋이 없으면 Mermaid 가 그리지 못함).
  const mergeProblems = new Map(others.map((b) => [b, mergeProblemAt(code, b)]));
  const mergeable = others.filter((b) => !mergeProblems.get(b));
  const mergeTarget = mergeable.includes(merge) ? merge : (mergeable[0] ?? "");
  const addMerge = (e: FormEvent) => {
    e.preventDefault();
    if (!mergeTarget) return;
    append(mergeLine(mergeTarget, mergeTag));
    setMergeTag("");
  };

  // 체리픽
  const [pick, setPick] = useState("");
  const [pickTag, setPickTag] = useState("");
  const pickTarget = pickable.some((c) => c.id === pick) ? pick : (pickable[0]?.id ?? "");
  const addPick = (e: FormEvent) => {
    e.preventDefault();
    if (!pickTarget) return;
    append(cherryPickLine(pickTarget, pickTag));
    setPickTag("");
  };

  return (
    <div className={styles.palette}>
      <div className={styles.section}>
        <div className={styles.sectionTitle}>방향</div>
        <OptionGroup label="방향" options={GIT_DIRECTIONS} value={model.direction} onChange={(d) => onReplaceCode(setGitDirection(code, model, d))} />
      </div>

      <p className={styles.hint}>
        gitGraph는 줄 순서가 곧 흐름이라 코드 맨 끝에 추가합니다. 현재 브랜치: <strong>{current}</strong>
      </p>

      <form className={styles.section} onSubmit={addCommit}>
        <Title guide={GIT_GUIDES.commit}>커밋 추가</Title>
        <div className={styles.row}>
          <label className={styles.field}>
            id
            <input value={id} placeholder="비우면 자동" onChange={(e) => setId(e.target.value)} />
          </label>
          <label className={styles.field}>
            태그
            <input value={tag} placeholder="예: v1.0" onChange={(e) => setTag(e.target.value)} />
          </label>
        </div>
        <div className={styles.field}>
          종류
          <OptionGroup label="커밋 종류" options={GIT_COMMIT_TYPES} value={type} onChange={setType} />
        </div>
        {cError && <div className={styles.error}>{cError}</div>}
        <div className={styles.actions}>
          <span className={`${styles.preview} ellipsis`}>{commitLine(id, type, tag)}</span>
          <AddButton />
        </div>
      </form>

      <form className={styles.section} onSubmit={addBranch}>
        <Title guide={GIT_GUIDES.branch}>브랜치 만들기</Title>
        <label className={styles.field}>
          <span>
            브랜치 이름<span className={styles.required}>*</span>
          </span>
          <input value={branch} required placeholder="예: develop" onChange={(e) => setBranch(e.target.value)} />
        </label>
        {bError && <div className={styles.error}>{bError}</div>}
        <div className={styles.actions}>
          <span className={styles.hint}>만든 뒤 그 브랜치로 이동합니다.</span>
          <AddButton />
        </div>
      </form>

      <form className={styles.section} onSubmit={addCheckout}>
        <Title guide={GIT_GUIDES.checkout}>브랜치 이동</Title>
        {others.length ? (
          <label className={styles.field}>
            이동할 브랜치
            <select value={checkoutTarget} onChange={(e) => setCheckout(e.target.value)}>
              {others.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className={styles.hint}>다른 브랜치가 없습니다.</p>
        )}
        <div className={styles.actions}>
          <span />
          <AddButton disabled={!others.length} />
        </div>
      </form>

      <form className={styles.section} onSubmit={addMerge}>
        <Title guide={GIT_GUIDES.merge}>병합</Title>
        {others.length ? (
          <div className={styles.row}>
            <label className={styles.field}>
              {`${current}에 합칠 브랜치`}
              <select value={mergeTarget} onChange={(e) => setMerge(e.target.value)}>
                {others.map((b) => (
                  <option key={b} value={b} disabled={!!mergeProblems.get(b)}>
                    {mergeProblems.get(b) ? `${b} (새 커밋 없음)` : b}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              태그
              <input value={mergeTag} placeholder="예: v1.0" onChange={(e) => setMergeTag(e.target.value)} />
            </label>
          </div>
        ) : (
          <p className={styles.hint}>합칠 다른 브랜치가 없습니다.</p>
        )}
        {others.length > 0 && !mergeable.length && (
          <p className={styles.hint}>{`${current}로 합칠 새 커밋이 있는 브랜치가 없습니다. 합칠 브랜치에 커밋을 먼저 추가해 주세요.`}</p>
        )}
        <div className={styles.actions}>
          <span />
          <AddButton disabled={!mergeTarget} />
        </div>
      </form>

      <form className={styles.section} onSubmit={addPick}>
        <Title guide={GIT_GUIDES.cherryPick}>체리픽</Title>
        {pickable.length ? (
          <div className={styles.row}>
            <label className={styles.field}>
              가져올 커밋
              <select value={pickTarget} onChange={(e) => setPick(e.target.value)}>
                {pickable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {`${c.id} (${c.branch})`}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              태그
              <input value={pickTag} onChange={(e) => setPickTag(e.target.value)} />
            </label>
          </div>
        ) : (
          <p className={styles.hint}>가져올 수 있는 커밋이 없습니다. 다른 브랜치에 id를 지정한 커밋이 있고, 현재 브랜치에도 커밋이 있어야 합니다.</p>
        )}
        <div className={styles.actions}>
          <span />
          <AddButton disabled={!pickable.length} />
        </div>
      </form>
    </div>
  );
}
