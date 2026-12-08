import { NextResponse, type NextRequest } from "next/server";

/**
 * CSRF 방지: 상태를 바꾸는 API 요청(POST·PUT·PATCH·DELETE)은 같은 사이트에서 온 것만 받는다.
 * 브라우저는 다른 사이트에서 보낸 요청에 Origin·Sec-Fetch-Site를 붙이므로 이를 확인한다.
 * (실제 로그인·권한 확인은 각 API의 requireAuth에서 한다)
 */
export function proxy(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return NextResponse.next();
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let crossOrigin = site === "cross-site";
  if (!crossOrigin && origin && host) {
    try {
      crossOrigin = new URL(origin).host !== host;
    } catch {
      crossOrigin = true;
    }
  }
  if (crossOrigin) {
    return NextResponse.json({ ok: false, error: { code: "bad_origin", message: "다른 사이트에서 보낸 요청은 받을 수 없습니다." } }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
