export type DiagramType = "flowchart" | "sequence" | "erd" | "state" | "timeline" | "packet" | "gitgraph" | "gantt";

export const DIAGRAM_TYPE_LABEL: Record<DiagramType, string> = {
  flowchart: "Flowchart",
  sequence: "Sequence",
  erd: "ERD",
  state: "State",
  timeline: "Timeline",
  packet: "Packet",
  gitgraph: "Git Graph",
  gantt: "Gantt",
};

/** GET /api/diagrams 응답 항목 (response.DiagramSummary) */
export interface DiagramSummary {
  id: string;
  title: string;
  type: DiagramType;
  updatedAt: string;
}

/** GET/POST/PUT /api/diagrams/:id 응답 (response.DiagramDetail) */
export interface DiagramDetail {
  id: string;
  title: string;
  type: DiagramType;
  code: string;
  createdAt: string;
  updatedAt: string;
}

/** POST/PUT 요청 본문 (request.DiagramRequest) */
export interface DiagramInput {
  title: string;
  type: DiagramType;
  code: string;
}
