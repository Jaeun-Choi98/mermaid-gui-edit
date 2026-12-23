import { request } from "./client";

/** 백엔드 response.UserItem (관리자 전용 사용자 목록 항목) */
export interface UserItem {
  name: string;
  idHash: string;
}

export function listUsers(): Promise<UserItem[]> {
  return request<UserItem[]>("/api/users");
}

export function addUser(name: string, id: string, password: string): Promise<UserItem> {
  return request<UserItem>("/api/users", { method: "POST", body: JSON.stringify({ name, id, password }) });
}

export function deleteUser(idHash: string): Promise<null> {
  return request<null>(`/api/users/${encodeURIComponent(idHash)}`, { method: "DELETE" });
}

export function resetPassword(idHash: string, password: string): Promise<null> {
  return request<null>(`/api/users/${encodeURIComponent(idHash)}/password`, {
    method: "PUT",
    body: JSON.stringify({ password }),
  });
}
