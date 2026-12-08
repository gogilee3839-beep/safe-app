import { SignalsPutSchema } from "@/domain/signal";
import { currentProfile, handle, ok, parseBody, service } from "@/server/http";

export async function GET() {
  return handle(async () => {
    const { current } = await currentProfile();
    return ok(await service().getSignals(current.id));
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const body = await parseBody(req, SignalsPutSchema);
    const cur = await service().getSignals(current.id);
    const saved = await service().saveSignals(current.id, { fm: body.fm, fx: body.fx ?? cur.fx }, body.version);
    return ok(saved);
  });
}
