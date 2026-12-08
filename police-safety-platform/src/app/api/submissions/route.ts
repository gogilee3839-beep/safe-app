import { authService, handle, ok, requireAuth } from "@/server/http";

/** 내 마지막 제출 */
export async function GET() {
  return handle(async () => {
    const ctx = await requireAuth();
    return ok(await authService().lastSubmission(ctx));
  });
}

/** 우리 관서 요약을 상급 관서에 제출 */
export async function POST() {
  return handle(async () => {
    const ctx = await requireAuth();
    return ok(await authService().submit(ctx), { status: 201 });
  });
}
