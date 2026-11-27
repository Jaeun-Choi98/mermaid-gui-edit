import { request } from "./client";
import type { DiagramDetail, DiagramInput, DiagramSummary } from "../types/diagram";

export function listDiagrams(): Promise<DiagramSummary[]> {
  return request<DiagramSummary[]>("/api/diagrams");
}

export function getDiagram(id: string): Promise<DiagramDetail> {
  return request<DiagramDetail>(`/api/diagrams/${encodeURIComponent(id)}`);
}

export function createDiagram(input: DiagramInput): Promise<DiagramDetail> {
  return request<DiagramDetail>("/api/diagrams", { method: "POST", body: JSON.stringify(input) });
}

export function updateDiagram(id: string, input: DiagramInput): Promise<DiagramDetail> {
  return request<DiagramDetail>(`/api/diagrams/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export function deleteDiagram(id: string): Promise<null> {
  return request<null>(`/api/diagrams/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** 전체 다이어그램 (코드 포함) */
export function exportDiagrams(): Promise<DiagramDetail[]> {
  return request<DiagramDetail[]>("/api/diagrams/export");
}

/** 항상 새 다이어그램으로 추가한다. */
export function importDiagrams(items: DiagramInput[]): Promise<DiagramSummary[]> {
  return request<DiagramSummary[]>("/api/diagrams/import", { method: "POST", body: JSON.stringify(items) });
}
