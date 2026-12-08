import type { WorkflowTransfer } from "@/domain/workflow";
import { api } from "@/lib/api";
import { toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";

export interface WorkflowTransferResponse {
  added: boolean;
  duplicate: boolean;
  targetChapter: number;
  label: string;
  version: number;
  progress: number;
}

export async function transferWorkflow(
  payload: WorkflowTransfer,
): Promise<WorkflowTransferResponse | null> {
  try {
    const res = await api<WorkflowTransferResponse>("/api/workflow/transfer", {
      method: "POST",
      json: payload,
    });
    if (res.added) {
      useWorkspace.getState().setProgress(res.targetChapter, res.progress);
      useWorkspace.getState().bumpEpoch();
      toast(`${res.targetChapter}장으로 이관했습니다: ${res.label}`);
    } else {
      toast(`${res.targetChapter}장에 이미 등록된 항목입니다: ${res.label}`);
    }
    return res;
  } catch (err) {
    toast(err instanceof Error ? err.message : "이관 중 오류가 발생했습니다.");
    return null;
  }
}
