import { currentProfile, handle, ok, parseChapterNo, service } from "@/server/http";

/** 장 결과 텍스트 (서버에서 계산) */
export async function GET(_req: Request, ctx: RouteContext<"/api/chapters/[n]/text">) {
  return handle(async () => {
    const no = parseChapterNo((await ctx.params).n);
    const { current } = await currentProfile();
    return ok({ text: await service().chapterText(current.id, no) });
  });
}
