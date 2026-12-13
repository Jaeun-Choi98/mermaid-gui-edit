import type { DiagramType } from "../types/diagram";
import type { Selection } from "../types/selection";
import { parsePacket } from "./models/packet";
import { parseState, START_END } from "./models/state";

/**
 * Mermaid 가 그린 SVG 요소와 코드 요소를 서로 찾는다.
 * Mermaid 12 는 노드 id(<렌더id>-flowchart-<ID>-<n>)와 data-et / data-id 속성을 붙인다.
 * 연결/메시지는 SVG 에 나오는 순서가 코드에 나온 순서와 같다.
 */

const HIT = "hit-area";

function idPart(el: Element, kind: string): string | null {
  const m = new RegExp(`-${kind}-(.+)-\\d+$`).exec(el.id);
  return m ? m[1] : null;
}

function edgePaths(svg: SVGSVGElement): Element[] {
  return [...svg.querySelectorAll(`path[data-et="edge"]:not(.${HIT}):not(.note-edge)`)];
}

function messages(svg: SVGSVGElement): Element[] {
  return [...svg.querySelectorAll(`[data-et="message"]:not(.${HIT})`)];
}

/** 선은 얇아서 클릭하기 어렵다. 투명하고 굵은 복제본을 위에 겹쳐 클릭 영역을 넓힌다. */
export function addHitAreas(type: DiagramType, svg: SVGSVGElement) {
  const targets = type === "sequence" ? messages(svg) : ["flowchart", "state", "erd"].includes(type) ? edgePaths(svg) : [];
  targets.forEach((el, i) => {
    const hit = el.cloneNode(false) as SVGElement;
    hit.removeAttribute("id");
    hit.removeAttribute("marker-start");
    hit.removeAttribute("marker-end");
    hit.removeAttribute("style");
    hit.setAttribute("class", HIT);
    hit.setAttribute("data-hit", String(i));
    hit.removeAttribute("data-et");
    el.after(hit);
  });
}

function stateNodeSelection(code: string, raw: string): Selection {
  const model = parseState(code);
  if (model.states.has(raw)) return { kind: "node", id: raw };
  const m = /^(.+)_(start|end)$/.exec(raw);
  if (m) return { kind: "node", id: START_END, scope: m[1] === "root" ? null : m[1] };
  return { kind: "node", id: raw };
}

function packetSelection(code: string, svg: SVGSVGElement, el: Element): Selection | null {
  const all = [...svg.querySelectorAll("rect.packetBlock, text.packetByte, text.packetLabel")];
  let i = all.indexOf(el);
  if (i === -1) return null;
  while (i >= 0 && !all[i].matches("rect.packetBlock")) i--;
  if (i < 0) return null;
  // 블록(rect) 다음에 나오는 첫 번째 시작 비트 번호로 필드를 찾는다.
  for (let j = i + 1; j < all.length && !all[j].matches("rect.packetBlock"); j++) {
    if (all[j].matches("text.packetByte")) {
      const bit = Number(all[j].textContent);
      const index = parsePacket(code).blocks.findIndex((b) => bit >= b.start && bit <= b.end);
      return index === -1 ? null : { kind: "item", index };
    }
  }
  return null;
}

/** gitGraph 커밋 모양에서 커밋 id 를 뺀 나머지 클래스 (종류/브랜치 색 표시) */
const GIT_SHAPE_CLASS = /^(commit|commit-merge|commit-reverse|commit-cherry-pick|commit-highlight-outer|commit-highlight-inner|commit(-highlight)?\d+)$/;

/**
 * gitGraph 커밋 모양을 커밋별로 묶는다. Mermaid 는 커밋 순서대로 모양을 그리고,
 * 모양마다 "commit <커밋 id 단어들> commitN" 클래스를 붙이므로 id 부분이 같은 연속 요소를 한 커밋으로 본다.
 */
function gitCommitGroups(svg: SVGSVGElement): Element[][] {
  const groups: Element[][] = [];
  let lastKey: string | null = null;
  for (const el of svg.querySelectorAll(".commit-bullets > .commit")) {
    const key = [...el.classList].filter((c) => !GIT_SHAPE_CLASS.test(c)).join(" ");
    if (key === lastKey) groups[groups.length - 1].push(el);
    else groups.push([el]);
    lastKey = key;
  }
  return groups;
}

function center(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

function gitSelection(svg: SVGSVGElement, el: Element): Selection | null {
  const groups = gitCommitGroups(svg);
  const bullet = el.closest(".commit-bullets > .commit");
  if (bullet) {
    const index = groups.findIndex((g) => g.includes(bullet));
    return index === -1 ? null : { kind: "item", index };
  }
  // 커밋 라벨/태그: 가장 가까운 커밋
  const label = el.closest(".commit-labels > g, text.tag-label, polygon.tag-label-bkg, circle.tag-hole");
  if (label && groups.length) {
    const p = center(label);
    let best = 0;
    let bestD = Infinity;
    groups.forEach((g, i) => {
      const c = center(g[0]);
      const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return { kind: "item", index: best };
  }
  const branch = el.closest("g.branchLabel, rect.branchLabelBkg, line.branch");
  if (branch) {
    const n = /(?:^|\s)(?:label|branch)(\d+)(?:\s|$)/.exec(branch.getAttribute("class") ?? "")?.[1];
    const labels = [...svg.querySelectorAll("g.branchLabel")];
    const g = n !== undefined ? labels[Number(n)] : branch;
    const name = g?.textContent?.trim();
    return name ? { kind: "node", id: name } : null;
  }
  return null;
}

/** 클릭한 요소를 Selection 으로 바꾼다. 선택할 수 없는 곳이면 null */
export function resolveTarget(type: DiagramType, code: string, svg: SVGSVGElement, target: Element): Selection | null {
  let el: Element | null = target;
  const hit = target.closest(`.${HIT}`);
  if (hit) {
    const list = type === "sequence" ? messages(svg) : edgePaths(svg);
    el = list[Number(hit.getAttribute("data-hit"))] ?? null;
    if (!el) return null;
  }

  switch (type) {
    case "flowchart":
    case "erd":
    case "state": {
      const kind = type === "flowchart" ? "flowchart" : type === "erd" ? "entity" : "state";
      const edge = el.closest(`path[data-et="edge"]`) ?? el.closest(".edgeLabel")?.querySelector("[data-id]");
      if (edge) {
        const dataId = edge.getAttribute("data-id");
        const paths = edgePaths(svg);
        const index = paths.findIndex((p) => p.getAttribute("data-id") === dataId);
        return index === -1 ? null : { kind: "edge", index };
      }
      const node = el.closest("g.node");
      if (node) {
        const id = idPart(node, kind);
        if (!id || node.classList.contains("statediagram-note")) return null;
        return type === "state" ? stateNodeSelection(code, id) : { kind: "node", id };
      }
      if (type === "state") {
        const cluster = el.closest("g.statediagram-cluster[data-id]");
        if (cluster) return { kind: "node", id: cluster.getAttribute("data-id") ?? "" };
      }
      return null;
    }
    case "sequence": {
      const msg = el.closest(`[data-et="message"]`);
      if (msg) return { kind: "edge", index: messages(svg).indexOf(msg) };
      if (el.matches("text.messageText")) {
        return { kind: "edge", index: [...svg.querySelectorAll("text.messageText")].indexOf(el) };
      }
      const note = el.closest(`[data-et="note"]`);
      if (note) return { kind: "note", index: [...svg.querySelectorAll(`[data-et="note"]`)].indexOf(note) };
      const p = el.closest(`[data-et="participant"], [data-et="life-line"]`);
      if (p) return { kind: "node", id: p.getAttribute("data-id") ?? "" };
      return null;
    }
    case "timeline": {
      const node = el.closest(".timeline-node");
      if (!node) return null;
      return { kind: "item", index: [...svg.querySelectorAll(".timeline-node")].indexOf(node) };
    }
    case "packet":
      return packetSelection(code, svg, el.closest("rect.packetBlock, text.packetByte, text.packetLabel") ?? el);
    case "gitgraph":
      return gitSelection(svg, el);
    case "gantt":
      return ganttSelection(svg, el);
  }
}

/**
 * gantt: 작업 막대(rect.task)·이름(text.taskText)·그 줄 배경(rect.section)은 코드 순서의 작업,
 * 구간 제목(text.sectionTitle)은 같은 이름의 구간.
 */
function ganttSelection(svg: SVGSVGElement, el: Element): Selection | null {
  const title = el.closest("text.sectionTitle");
  if (title) return { kind: "node", id: title.textContent?.trim() ?? "" };
  for (const sel of ["rect.task", "text.taskText", "rect.section"]) {
    const hit = el.closest(sel);
    if (hit) return { kind: "item", index: [...svg.querySelectorAll(sel)].indexOf(hit) };
  }
  return null;
}

/** Selection 에 해당하는 SVG 요소들 (선택 표시용) */
export function findElements(type: DiagramType, code: string, svg: SVGSVGElement, sel: Selection): Element[] {
  switch (sel.kind) {
    case "node": {
      if (type === "gitgraph") {
        const i = [...svg.querySelectorAll("g.branchLabel")].findIndex((g) => g.textContent?.trim() === sel.id);
        return i === -1 ? [] : [...svg.querySelectorAll(`rect.branchLabelBkg.label${i}, line.branch.branch${i}`)];
      }
      if (type === "sequence") return [...svg.querySelectorAll(`[data-et="participant"][data-id="${CSS.escape(sel.id)}"]`)];
      if (type === "gantt") return [...svg.querySelectorAll("text.sectionTitle")].filter((t) => t.textContent?.trim() === sel.id);
      const kind = type === "flowchart" ? "flowchart" : type === "erd" ? "entity" : "state";
      const nodes = [...svg.querySelectorAll("g.node")].filter((n) => {
        const id = idPart(n, kind);
        if (!id) return false;
        if (type === "state" && sel.id === START_END) {
          const m = /^(.+)_(start|end)$/.exec(id);
          return !!m && (m[1] === "root" ? null : m[1]) === (sel.scope ?? null);
        }
        return id === sel.id;
      });
      if (nodes.length) return nodes;
      return type === "state" ? [...svg.querySelectorAll(`g.statediagram-cluster[data-id="${CSS.escape(sel.id)}"]`)] : [];
    }
    case "edge": {
      if (type === "sequence") {
        return [messages(svg)[sel.index], svg.querySelectorAll("text.messageText")[sel.index]].filter(Boolean) as Element[];
      }
      const p = edgePaths(svg)[sel.index];
      return p ? [p] : [];
    }
    case "note": {
      const n = svg.querySelectorAll(`[data-et="note"]`)[sel.index];
      return n ? [n] : [];
    }
    case "item": {
      if (type === "timeline") {
        const n = svg.querySelectorAll(".timeline-node")[sel.index];
        return n ? [n] : [];
      }
      if (type === "gitgraph") return gitCommitGroups(svg)[sel.index] ?? [];
      if (type === "gantt") return [svg.querySelectorAll("rect.task")[sel.index], svg.querySelectorAll("text.taskText")[sel.index]].filter(Boolean) as Element[];
      const block = parsePacket(code).blocks[sel.index];
      if (!block) return [];
      return [...svg.querySelectorAll("rect.packetBlock")].filter((r) => {
        let n = r.nextElementSibling;
        while (n && !n.matches("rect.packetBlock")) {
          if (n.matches("text.packetByte")) {
            const bit = Number(n.textContent);
            return bit >= block.start && bit <= block.end;
          }
          n = n.nextElementSibling;
        }
        return false;
      });
    }
  }
}
