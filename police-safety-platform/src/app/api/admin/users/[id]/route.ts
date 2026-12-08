import { UpdateUserSchema } from "@/domain/auth";
import { authService, handle, ok, parseBody, requireAuth } from "@/server/http";

/** 계정 수정: 이름·역할·소속·사용 중지·잠금 해제·비밀번호 초기화 (관할 안에서만) */
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/users/[id]">) {
  return handle(async () => {
    const auth = await requireAuth();
    const { id } = await ctx.params;
    const input = await parseBody(req, UpdateUserSchema);
    return ok(await authService().updateUser(auth.user, id, input));
  });
}
