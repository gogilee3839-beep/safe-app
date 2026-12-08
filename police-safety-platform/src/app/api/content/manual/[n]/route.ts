import { getManual } from "@/content/learn";
import { fail, handle, ok } from "@/server/http";

/** 사용 설명서. 0 = 처음 쓰는 분께 */
export async function GET(_req: Request, ctx: RouteContext<"/api/content/manual/[n]">) {
  return handle(async () => {
    const n = Number((await ctx.params).n);
    const m = Number.isInteger(n) ? getManual(n) : null;
    return m ? ok(m) : fail(404, "not_found", "설명서가 없습니다.");
  });
}
