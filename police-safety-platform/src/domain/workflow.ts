import { z } from "zod";
import { ch06, newTask6 } from "@/domain/chapters/ch06";
import { ch10, newRiskItem } from "@/domain/chapters/ch10";
import { ch12, newJob, newStep } from "@/domain/chapters/ch12";
import { ch15, newDoc } from "@/domain/chapters/ch15";
import { today } from "@/domain/chapters/types";

export const WorkflowTransferSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("signal_to_ch10"),
    funcName: z.string(),
    taskName: z.string().min(1),
    owner: z.string().optional(),
    note: z.string().optional(),
    riskP: z.number().int().min(1).max(5).optional(),
    riskS: z.number().int().min(1).max(5).optional(),
  }),
  z.object({
    kind: z.literal("signal_to_ch06"),
    funcName: z.string(),
    taskName: z.string().min(1),
    owner: z.string().optional(),
    nextAction: z.string().optional(),
  }),
  z.object({
    kind: z.literal("ch09_to_ch10"),
    taskName: z.string().min(1),
    owner: z.string().optional(),
    p: z.number().int().min(1).max(5),
    s: z.number().int().min(1).max(5),
    ctrl: z.string().optional(),
  }),
  z.object({
    kind: z.literal("ch09_to_ch12"),
    taskName: z.string().min(1),
    owner: z.string().optional(),
    ctrl: z.string().optional(),
  }),
  z.object({
    kind: z.literal("ch10_to_ch06"),
    itemName: z.string().min(1),
    owner: z.string().optional(),
    ctl: z.string().optional(),
  }),
  z.object({
    kind: z.literal("ch10_to_ch12"),
    itemName: z.string().min(1),
    owner: z.string().optional(),
    ctl: z.string().optional(),
  }),
  z.object({
    kind: z.literal("ch16_to_ch15"),
    title: z.string().min(1),
    src: z.string().optional(),
    url: z.string().optional(),
    tags: z.string().optional(),
    sum: z.string().optional(),
    dep: z.string().optional(),
    own: z.string().optional(),
  }),
]);

export type WorkflowTransfer = z.infer<typeof WorkflowTransferSchema>;

export const TRANSFER_TARGET_CHAPTER: Record<WorkflowTransfer["kind"], 6 | 10 | 12 | 15> = {
  signal_to_ch10: 10,
  signal_to_ch06: 6,
  ch09_to_ch10: 10,
  ch09_to_ch12: 12,
  ch10_to_ch06: 6,
  ch10_to_ch12: 12,
  ch16_to_ch15: 15,
};

export interface TransferApplyResult {
  added: boolean;
  duplicate?: boolean;
  targetChapter: 6 | 10 | 12 | 15;
  data: unknown;
  label: string;
}

function addCh06Task(
  currentRaw: unknown,
  title: string,
  owner: string,
  note: string,
): TransferApplyResult {
  const data = ch06.normalize(currentRaw);
  const cleanTitle = title.trim();
  if (data.tasks.some((t) => t.t.trim() === cleanTitle)) {
    return { added: false, duplicate: true, targetChapter: 6, data, label: cleanTitle };
  }
  const base = newTask6();
  data.tasks.push({
    ...base,
    t: cleanTitle,
    o: owner.trim() || base.o,
    r: note.trim() || base.r,
  });
  return { added: true, targetChapter: 6, data, label: cleanTitle };
}

function addCh10Item(
  currentRaw: unknown,
  opts: { name: string; p: number; i: number; dep: string; ctl: string; note: string },
): TransferApplyResult {
  const data = ch10.normalize(currentRaw);
  const cleanName = opts.name.trim();
  if (data.items.some((x) => x.n.trim() === cleanName)) {
    return { added: false, duplicate: true, targetChapter: 10, data, label: cleanName };
  }
  const base = newRiskItem();
  data.items.push({
    ...base,
    n: cleanName,
    p: opts.p,
    i: opts.i,
    dep: opts.dep.trim() || base.dep,
    ctl: opts.ctl.trim() || base.ctl,
    note: opts.note.trim() || base.note,
  });
  return { added: true, targetChapter: 10, data, label: cleanName };
}

function addCh12Job(
  currentRaw: unknown,
  title: string,
  owner: string,
  controlText: string,
): TransferApplyResult {
  const data = ch12.normalize(currentRaw);
  const cleanTitle = title.trim();
  if (data.jobs.some((j) => j.n.trim() === cleanTitle)) {
    return { added: false, duplicate: true, targetChapter: 12, data, label: cleanTitle };
  }
  const base = newJob();
  const cleanCtrl = controlText.trim();
  const steps = cleanCtrl
    ? [{ ...newStep(), t: cleanTitle, ctl: cleanCtrl }]
    : base.steps;
  data.jobs.push({
    ...base,
    n: cleanTitle,
    team: owner.trim() || base.team,
    dt: today(),
    steps,
  });
  return { added: true, targetChapter: 12, data, label: cleanTitle };
}

export function applyWorkflowTransfer(
  currentRaw: unknown,
  payload: WorkflowTransfer,
): TransferApplyResult {
  switch (payload.kind) {
    case "signal_to_ch10": {
      const label = payload.funcName.trim()
        ? `[${payload.funcName.trim()}] ${payload.taskName.trim()}`
        : payload.taskName.trim();
      return addCh10Item(currentRaw, {
        name: label,
        p: payload.riskP ?? 3,
        i: payload.riskS ?? 3,
        dep: payload.owner ?? payload.funcName,
        ctl: "",
        note: payload.note ? `안전 신호등 연계: ${payload.note}` : "안전 신호등에서 이관됨",
      });
    }
    case "signal_to_ch06": {
      const label = payload.funcName.trim()
        ? `[${payload.funcName.trim()}] ${payload.taskName.trim()}`
        : payload.taskName.trim();
      return addCh06Task(
        currentRaw,
        label,
        payload.owner ?? "",
        payload.nextAction ? `안전 신호등 연계: ${payload.nextAction}` : "안전 신호등에서 이관됨",
      );
    }
    case "ch09_to_ch10":
      return addCh10Item(currentRaw, {
        name: payload.taskName,
        p: payload.p,
        i: payload.s,
        dep: payload.owner ?? "",
        ctl: payload.ctrl ?? "",
        note: "9장 현장 위험도 평가에서 이관됨",
      });
    case "ch09_to_ch12":
      return addCh12Job(currentRaw, payload.taskName, payload.owner ?? "", payload.ctrl ?? "");
    case "ch10_to_ch06":
      return addCh06Task(
        currentRaw,
        payload.itemName,
        payload.owner ?? "",
        payload.ctl ? `통제 대책 연계: ${payload.ctl}` : "10장 위험 우선순위 표에서 이관됨",
      );
    case "ch10_to_ch12":
      return addCh12Job(currentRaw, payload.itemName, payload.owner ?? "", payload.ctl ?? "");
    case "ch16_to_ch15": {
      const data = ch15.normalize(currentRaw);
      const cleanTitle = payload.title.trim();
      if (data.docs.some((d) => d.t.trim() === cleanTitle)) {
        return { added: false, duplicate: true, targetChapter: 15, data, label: cleanTitle };
      }
      const base = newDoc();
      data.docs.push({
        ...base,
        t: cleanTitle,
        src: payload.src?.trim() || base.src,
        url: payload.url?.trim() || base.url,
        tags: payload.tags?.trim() || base.tags,
        sum: payload.sum?.trim() || base.sum,
        dep: payload.dep?.trim() || base.dep,
        own: payload.own?.trim() || base.own,
        dt: today(),
        v: 1,
      });
      return { added: true, targetChapter: 15, data, label: cleanTitle };
    }
  }
}
