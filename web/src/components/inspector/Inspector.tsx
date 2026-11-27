import type { JSX } from "react";
import type { DiagramType } from "../../types/diagram";
import type { InspectorProps } from "./common";
import { ErdInspector } from "./ErdInspector";
import { FlowchartInspector } from "./FlowchartInspector";
import { PacketInspector } from "./PacketInspector";
import { SequenceInspector } from "./SequenceInspector";
import { StateInspector } from "./StateInspector";
import { TimelineInspector } from "./TimelineInspector";

const INSPECTORS: Record<DiagramType, (props: InspectorProps) => JSX.Element> = {
  flowchart: FlowchartInspector,
  sequence: SequenceInspector,
  erd: ErdInspector,
  state: StateInspector,
  timeline: TimelineInspector,
  packet: PacketInspector,
};

/** 미리보기에서 선택한 요소를 수정하는 패널 */
export function Inspector({ type, ...props }: InspectorProps & { type: DiagramType }) {
  const Component = INSPECTORS[type];
  return <Component {...props} />;
}
