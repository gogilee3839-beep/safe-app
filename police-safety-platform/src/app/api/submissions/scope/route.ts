import { AggModeSchema } from "@/domain/aggregate";
import { authService, handle, ok, requireAuth } from "@/server/http";

/** 관할 범위의 최신 제출·미제출·비교표 (관리자) */
export async function GET(req: Request) {
  return handle(async () => {
    const ctx = await requireAuth();
    const raw = new URL(req.url).searchParams.get("mode");
    const mode = raw ? AggModeSchema.parse(raw) : ctx.user.role === "station" ? "org" : ctx.user.role === "sido" ? "ps" : "sido";
    return ok(await authService().scopeView(ctx, mode));
  });
}
