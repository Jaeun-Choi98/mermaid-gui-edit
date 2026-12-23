import { request } from "./client";

/** 백엔드 response.UserInfo (로그인한 계정). 평문 ID 와 idHash 는 받지 않는다. */
export interface UserInfo {
  name: string;
  admin: boolean;
}

export function login(id: string, password: string): Promise<UserInfo> {
  return request<UserInfo>("/api/auth/login", { method: "POST", body: JSON.stringify({ id, password }) });
}

export function logout(): Promise<null> {
  return request<null>("/api/auth/logout", { method: "POST" });
}

/** 로그인하지 않았으면 ApiError(result 6) 를 던진다. */
export function getMe(): Promise<UserInfo> {
  return request<UserInfo>("/api/auth/me");
}
