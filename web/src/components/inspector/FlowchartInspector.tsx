import { useMemo } from "react";
import { deleteFlowEdge, deleteFlowNode, parseFlowchart, setFlowEdge, setFlowNode } from "../../utils/models/flowchart";
import type { FlowLinkKey } from "../../utils/models/flowchart";
import { FLOW_LINKS, FLOW_SHAPES } from "../palette/guides";
import { OptionGroup } from "../palette/OptionGroup";
import { ShapeIcon } from "../palette/ShapeIcon";
import { ApplyField, ConnectButton, DeleteSection, Field, InspectorTitle, inspectorStyles as styles, NotFound } from "./common";
import type { InspectorProps } from "./common";

function nodeDeleteMessage(id: string, edges: number): string {
  return `"${id}" 노드를 삭제합니다.${edges ? ` 이 노드에 이어진 연결 ${edges}개도 함께 삭제됩니다.` : ""}`;
}

export function FlowchartInspector({ code, selection, onChange, onStartConnect, onDelete }: InspectorProps) {
  const model = useMemo(() => parseFlowchart(code), [code]);

  if (selection.kind === "node") {
    const node = model.nodes.get(selection.id);
    if (!node) return <NotFound />;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="노드" name={node.id} />
        <Field label="도형">
          <OptionGroup
            label="도형"
            grid
            options={FLOW_SHAPES}
            value={node.shapeKey}
            onChange={(key) => onChange(setFlowNode(code, node, key, node.label))}
            renderOption={(o) => (
              <>
                <ShapeIcon shape={o.key} />
                <span>{o.name}</span>
              </>
            )}
          />
        </Field>
        <ApplyField label="텍스트" value={node.label} onApply={(v) => onChange(setFlowNode(code, node, node.shapeKey, v))} />
        <ConnectButton onClick={onStartConnect} />
        <DeleteSection
          message={nodeDeleteMessage(node.id, model.edges.filter((e) => e.from === node.id || e.to === node.id).length)}
          next={deleteFlowNode(code, node.id)}
          unsupported="& 로 묶인 연결이 있어서 코드에서 직접 삭제해 주세요."
          onDelete={onDelete}
        />
      </div>
    );
  }

  if (selection.kind === "edge") {
    const edge = model.edges[selection.index];
    if (!edge) return <NotFound />;
    return (
      <div className={styles.palette}>
        <InspectorTitle kind="연결" name={`${edge.from} → ${edge.to}`} />
        <Field label="연결선">
          <OptionGroup
            label="연결선"
            options={FLOW_LINKS}
            value={edge.linkKey}
            onChange={(key) => onChange(setFlowEdge(code, edge, key as FlowLinkKey, edge.label))}
          />
        </Field>
        <ApplyField label="라벨" value={edge.label} placeholder="비우면 라벨 없음" onApply={(v) => onChange(setFlowEdge(code, edge, edge.linkKey, v))} />
        {edge.shared && <p className="muted">이 연결은 & 로 함께 정의되어 있어서, 같은 줄의 다른 연결에도 함께 적용됩니다.</p>}
        <DeleteSection
          message={`"${edge.from} → ${edge.to}" 연결을 삭제합니다. 양쪽 노드는 남습니다.`}
          next={deleteFlowEdge(code, edge)}
          unsupported="& 로 묶인 연결은 코드에서 직접 삭제해 주세요."
          onDelete={onDelete}
        />
      </div>
    );
  }
  return <NotFound />;
}
