import { CreateUserSchema, assignableRoles } from "@/domain/auth";
import { authService, handle, ok, parseBody, requireAuth } from "@/server/http";

/** 관할 안 계정 목록 + 줄 수 있는 역할 + 계정이 없는 기존 작업 공간 */
export async function GET() {
  return handle(async () => {
    const ctx = await requireAuth();
    const s = authService();
    const [users, orphans] = await Promise.all([s.listUsers(ctx.user), s.orphanProfiles(ctx.user)]);
    return ok({ users, roles: assignableRoles(ctx.user.role), orphanProfiles: orphans });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const ctx = await requireAuth();
    const input = await parseBody(req, CreateUserSchema);
    return ok(await authService().createUser(ctx.user, input), { status: 201 });
  });
}
