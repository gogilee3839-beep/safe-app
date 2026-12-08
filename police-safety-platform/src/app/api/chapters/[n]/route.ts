import { ChapterPutSchema } from "@/domain/workspace";
import { currentProfile, handle, ok, parseBody, parseChapterNo, service } from "@/server/http";

export async function GET(_req: Request, ctx: RouteContext<"/api/chapters/[n]">) {
  return handle(async () => {
    const no = parseChapterNo((await ctx.params).n);
    const { current } = await currentProfile();
    return ok(await service().getChapter(current.id, no));
  });
}

/** 장 입력 저장. version이 다르면 409 */
export async function PUT(req: Request, ctx: RouteContext<"/api/chapters/[n]">) {
  return handle(async () => {
    const no = parseChapterNo((await ctx.params).n);
    const { data, version } = await parseBody(req, ChapterPutSchema);
    const { current } = await currentProfile();
    return ok(await service().saveChapter(current.id, no, data, version));
  });
}
