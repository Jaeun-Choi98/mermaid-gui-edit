/** 백엔드 response.BaseResponse */
export interface BaseResponse<T> {
  result: number;
  data: T;
}

const RESULT_SUCCESS = 0;
/** 세션이 없거나 만료됨 */
export const RESULT_INVALID_TOKEN = 6;

/** 백엔드 response 패키지의 result 코드별 안내 문구 */
const RESULT_MESSAGE: Record<number, string> = {
  1: "서버에서 오류가 발생했습니다.",
  5: "입력값이 올바르지 않습니다.",
  6: "로그인이 필요합니다.",
  7: "다이어그램을 찾을 수 없습니다.",
  8: "이미 사용 중인 ID입니다.",
  9: "권한이 없습니다.",
  10: "사용자를 찾을 수 없습니다.",
  11: "로그인에 여러 번 실패했습니다. 1분 뒤에 다시 시도해 주세요.",
  100: "ID 또는 비밀번호가 올바르지 않습니다.",
};

export class ApiError extends Error {
  readonly result: number | null;

  constructor(message: string, result: number | null) {
    super(message);
    this.name = "ApiError";
    this.result = result;
  }
}

let onUnauthorized: (() => void) | null = null;

/** 세션 만료(401 + result 6) 시 호출할 함수를 등록한다. 로그인 화면/다시 로그인 창을 띄우는 데 쓴다. */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

/**
 * 공용 fetch 래퍼. result 가 성공이 아니면 ApiError 를 던진다.
 * 로그인 실패(result 100)도 401 이지만 세션 만료가 아니므로 등록한 처리를 부르지 않는다.
 */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiError("서버에 연결할 수 없습니다.", null);
  }

  let body: BaseResponse<T> | null = null;
  try {
    body = (await res.json()) as BaseResponse<T>;
  } catch {
    // 본문이 JSON 이 아닌 경우 (프록시 오류 등)
  }

  if (!body || typeof body.result !== "number") {
    throw new ApiError(`요청에 실패했습니다. (HTTP ${res.status})`, null);
  }
  if (body.result === RESULT_INVALID_TOKEN) onUnauthorized?.();
  if (body.result !== RESULT_SUCCESS) {
    throw new ApiError(RESULT_MESSAGE[body.result] ?? `요청에 실패했습니다. (코드 ${body.result})`, body.result);
  }
  return body.data;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return "알 수 없는 오류가 발생했습니다.";
}
