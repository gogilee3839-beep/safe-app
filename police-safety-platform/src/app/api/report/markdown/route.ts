import { currentProfile, handle, ok, service } from "@/server/http";

export async function GET() {
  return handle(async () => {
    const { current } = await currentProfile();
    return ok({ markdown: await service().reportMarkdown(current.id) });
  });
}
