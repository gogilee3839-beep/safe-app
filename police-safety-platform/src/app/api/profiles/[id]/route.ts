import { ProfileNameSchema } from "@/domain/workspace";
import { repo } from "@/server/repositories";
import { BadRequest, currentProfile, forbidWhenAuth, handle, ok, parseBody, setProfileCookie } from "@/server/http";

export async function PATCH(req: Request, ctx: RouteContext<"/api/profiles/[id]">) {
  return handle(async () => {
    forbidWhenAuth();
    const { id } = await ctx.params;
    const { name } = await parseBody(req, ProfileNameSchema);
    return ok(await repo().renameProfile(id, name));
  });
}

/** 담당자와 그 작업 공간 삭제. 마지막 한 명은 지울 수 없다. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/profiles/[id]">) {
  return handle(async () => {
    forbidWhenAuth();
    const { id } = await ctx.params;
    const { profiles, current } = await currentProfile();
    if (profiles.length < 2) throw new BadRequest("담당자가 한 명뿐이라 지울 수 없습니다.");
    await repo().deleteProfile(id);
    if (current.id === id) {
      const next = profiles.find((p) => p.id !== id)!;
      await setProfileCookie(next.id);
    }
    return ok({ deleted: id });
  });
}
