import { WorkflowTransferSchema } from "@/domain/workflow";
import { currentProfile, handle, ok, parseBody, service } from "@/server/http";

export async function POST(req: Request) {
  return handle(async () => {
    const body = await parseBody(req, WorkflowTransferSchema);
    const { current } = await currentProfile();
    const res = await service().transfer(current.id, body);
    return ok(res);
  });
}
