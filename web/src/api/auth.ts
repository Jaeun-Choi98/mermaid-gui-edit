import { request } from "./client";

/** 백엔드 response.UserInfo */
export interface UserInfo {
  id: string;
}

export function login(id: string, password: string): Promise<UserInfo> {
  return request<UserInfo>("/api/auth/login", { method: "POST", body: JSON.stringify({ id, password }) });
}

export function logout(): Promise<null> {
  return request<null>("/api/auth/logout", { method: "POST" });
}

/** 로그인하지 않았으면 null */
export function getMe(): Promise<UserInfo | null> {
  return request<UserInfo | null>("/api/auth/me");
}

/** 로그인/사용자 전환 화면용 계정 목록 (로그인 없이 조회) */
export function listUsers(): Promise<UserInfo[]> {
  return request<UserInfo[]>("/api/auth/users");
}
