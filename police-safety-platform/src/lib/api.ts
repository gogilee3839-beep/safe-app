import { hardNavigate } from "./nav";

/** 클라이언트에서 쓰는 API 호출 도우미 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...rest.headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "offline", "서버에 연결할 수 없습니다.");
  }
  const body = (await res.json().catch(() => null)) as
    | { ok: true; data: T }
    | { ok: false; error: { code: string; message: string } & Record<string, unknown> }
    | null;
  if (!body) throw new ApiError(res.status, "bad_response", "서버 응답을 읽을 수 없습니다.");
  if (!body.ok) {
    redirectForAuth(body.error.code);
    throw new ApiError(res.status, body.error.code, body.error.message, body.error);
  }
  return body.data;
}

/** 로그인이 풀렸거나 첫 비밀번호를 바꿔야 하면 해당 화면으로 보낸다 */
function redirectForAuth(code: string) {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  if (code === "unauthorized" && path !== "/login" && path !== "/setup") {
    hardNavigate(`/login?next=${encodeURIComponent(path + window.location.search)}`);
  } else if (code === "must_change_password" && path !== "/account") {
    hardNavigate("/account?first=1");
  }
}
