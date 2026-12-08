import { AggModeSchema } from "@/domain/aggregate";
import { currentProfile, handle, ok, service } from "@/server/http";

export async function GET(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const url = new URL(req.url);
    const rawMode = url.searchParams.get("mode");
    const mode = rawMode ? AggModeSchema.parse(rawMode) : undefined;
    const view = await service().getAggregateView(current.id, mode);
    return ok(view.comparison);
  });
}
