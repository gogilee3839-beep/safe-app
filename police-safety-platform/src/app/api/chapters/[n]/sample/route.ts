import { z } from "zod";
import { CHAPTER_MODULES } from "@/domain/chapters/registry";
import { BadRequest, currentProfile, handle, ok, parseBody, parseChapterNo, service } from "@/server/http";

/** 예시 데이터로 채워 저장 */
export async function POST(req: Request, ctx: RouteContext<"/api/chapters/[n]/sample">) {
  return handle(async () => {
    const no = parseChapterNo((await ctx.params).n);
    const m = CHAPTER_MODULES[no];
    if (!m?.sample) throw new BadRequest("이 장은 예시 불러오기를 지원하지 않습니다.");
    const { version } = await parseBody(req, z.object({ version: z.number().int().nonnegative() }));
    const { current } = await currentProfile();
    const s = service();
    const cur = await s.getChapter(current.id, no);
    return ok(await s.saveChapter(current.id, no, m.sample(m.normalize(cur.data)), version));
  });
}
