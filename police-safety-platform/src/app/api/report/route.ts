import { PromptReportPutSchema } from "@/domain/report";
import { currentProfile, handle, ok, parseBody, service } from "@/server/http";

export async function GET() {
  return handle(async () => {
    const { current } = await currentProfile();
    return ok(await service().getReport(current.id));
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    const { current } = await currentProfile();
    const body = await parseBody(req, PromptReportPutSchema);
    const { version, ...data } = body;
    return ok(await service().saveReport(current.id, data, version));
  });
}
