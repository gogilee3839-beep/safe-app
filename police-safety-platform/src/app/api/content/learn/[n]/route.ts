import { getLearn } from "@/content/learn";
import { handle, ok, parseChapterNo } from "@/server/http";

export async function GET(_req: Request, ctx: RouteContext<"/api/content/learn/[n]">) {
  return handle(async () => ok(getLearn(parseChapterNo((await ctx.params).n))));
}
