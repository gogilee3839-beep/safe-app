"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import LVROLE_RAW from "@/content/data/LVROLE.json";
import { CHAPTERS } from "@/content/chapters";
import { FUNCTION_BASIS_NOTE, resolveAssignedFuncIds } from "@/content/functions";
import {
  FMAP,
  SIGNAL_LABELS,
  TOOLN,
  actionPresetsForFunc,
  funcSignalCounts,
  normalizeSignals,
  riskPresetsForFunc,
  signalBriefingText,
  signalItemsForFunc,
  signalsText,
  summarizeSignals,
  type SignalEntry,
  type SignalStatus,
  type SignalsData,
  type SignalsRecord,
} from "@/domain/signal";
import { api, ApiError } from "@/lib/api";
import { transferWorkflow } from "@/lib/workflow";
import { useConflict } from "@/stores/conflict";
import { toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, Card, ConfirmButton, CopyButton, Field, Output, Pill, SignalDot, Stat, StatGrid, cx } from "@/components/ui";

const DEBOUNCE = 500;
const LVROLE = LVROLE_RAW as Record<string, string>;
const pendingKey = (profileId: string) => `psp-pending-signals:${profileId}`;

interface LoadedSignals {
  data: SignalsData;
  version: number;
}

function toggleChipText(current: string, chip: string): string {
  const parts = current
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const exists = parts.includes(chip);
  const next = exists ? parts.filter((part) => part !== chip) : [...parts, chip];
  return next.join(", ").slice(0, 300);
}

export function SignalBoard() {
  const { meta, current, epoch, setSignalSummary, setSaveState } = useWorkspace();
  const profileId = current?.id;

  const [loaded, setLoaded] = useState<LoadedSignals | null>(null);
  const [openFunc, setOpenFunc] = useState<Record<string, boolean>>({});
  const [newTask, setNewTask] = useState<Record<string, string>>({});
  const [filterMode, setFilterMode] = useState<"mine" | "all" | null>(null);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [summaryTab, setSummaryTab] = useState<"briefing" | "full">("briefing");

  const assignedIds = useMemo(() => resolveAssignedFuncIds(meta), [meta]);
  const assignedKey = assignedIds.join(",");

  const ref = useRef<LoadedSignals | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const inflight = useRef(false);
  const conflicted = useRef(false);
  const flushRef = useRef<() => Promise<void> | void>(() => {});
  const conflictKey = "signals";

  const flush = useCallback(async () => {
    if (!profileId || !ref.current || !dirty.current || inflight.current || conflicted.current) return;
    inflight.current = true;
    dirty.current = false;
    const { data, version } = ref.current;
    setSaveState("saving");
    try {
      const saved = await api<SignalsRecord & { summary: ReturnType<typeof summarizeSignals> }>("/api/signals", {
        method: "PUT",
        json: { fm: data.fm, fx: data.fx, version },
      });
      if (ref.current) ref.current = { ...ref.current, version: saved.version };
      localStorage.removeItem(pendingKey(profileId));
      setSignalSummary(saved.summary);
      useConflict.getState().clear(conflictKey);
      setSaveState(dirty.current ? "saving" : "saved");
    } catch (e) {
      const err = e as ApiError;
      if (err.code === "conflict") {
        const cur = (err.extra?.current ?? {}) as Partial<SignalsRecord>;
        const serverData = normalizeSignals(cur);
        const serverVersion = cur.version ?? 0;
        conflicted.current = true;
        dirty.current = true;
        setSaveState("error");
        useConflict.getState().report({
          key: conflictKey,
          label: "현장 위험 빠른 점검",
          onReload: () => {
            const next: LoadedSignals = { data: serverData, version: serverVersion };
            ref.current = next;
            setLoaded(next);
            setSignalSummary(summarizeSignals(serverData));
            localStorage.removeItem(pendingKey(profileId));
            dirty.current = false;
            conflicted.current = false;
            setSaveState("saved");
            toast("서버의 최신 점검 내용으로 새로고침했습니다");
          },
          onOverwrite: async () => {
            if (!ref.current) return;
            ref.current = { ...ref.current, version: serverVersion };
            conflicted.current = false;
            dirty.current = true;
            await flushRef.current();
            if (!conflicted.current) toast("내 점검 입력으로 덮어썼습니다");
          },
        });
      } else {
        localStorage.setItem(pendingKey(profileId), JSON.stringify({ data, version }));
        dirty.current = true;
        setSaveState(err.code === "offline" ? "offline" : "error");
      }
    } finally {
      inflight.current = false;
      if (dirty.current && !conflicted.current && ref.current) {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => flushRef.current(), DEBOUNCE * 4);
      }
    }
  }, [profileId, setSaveState, setSignalSummary]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => {
    const onOnline = () => {
      if (dirty.current && !conflicted.current) flushRef.current();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  useEffect(() => {
    if (!profileId) return;
    let alive = true;
    conflicted.current = false;
    useConflict.getState().clear(conflictKey);
    api<SignalsRecord>("/api/signals")
      .then((r) => {
        if (!alive) return;
        let next: LoadedSignals = { data: normalizeSignals(r), version: r.version };
        const raw = localStorage.getItem(pendingKey(profileId));
        if (raw) {
          try {
            const p = JSON.parse(raw) as LoadedSignals;
            if (p.version === r.version) {
              next = { data: normalizeSignals(p.data), version: r.version };
              dirty.current = true;
            } else localStorage.removeItem(pendingKey(profileId));
          } catch {
            localStorage.removeItem(pendingKey(profileId));
          }
        }
        ref.current = next;
        setLoaded(next);
        setSignalSummary(summarizeSignals(next.data));

        const initialOpen: Record<string, boolean> = {};
        const assignedSet = new Set(assignedKey ? assignedKey.split(",") : []);
        for (const f of FMAP) {
          const c = funcSignalCounts(next.data, f[0]);
          if (assignedSet.has(f[0]) || c[1] + c[2] > 0) initialOpen[f[0]] = true;
        }
        if (Object.keys(initialOpen).length === 0 && FMAP.length > 0) {
          initialOpen[FMAP[0][0]] = true;
        }
        setOpenFunc(initialOpen);
        if (dirty.current) flushRef.current();
      })
      .catch(() => toast("현장 위험 점검 목록을 불러오지 못했습니다"));
    return () => {
      alive = false;
    };
  }, [profileId, epoch, assignedKey, setSignalSummary]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (!conflicted.current) flush();
      useConflict.getState().clear(conflictKey);
    },
    [flush],
  );

  const updateEntry = useCallback(
    (itemId: string, patchEntry: Partial<SignalEntry>) => {
      if (!ref.current) return;
      const prev = ref.current.data;
      const cur = prev.fm[itemId] ?? { who: "", st: -1 as SignalStatus, rk: "", nx: "" };
      const nextData: SignalsData = {
        ...prev,
        fm: { ...prev.fm, [itemId]: { ...cur, ...patchEntry } },
      };
      ref.current = { ...ref.current, data: nextData };
      setLoaded(ref.current);
      setSignalSummary(summarizeSignals(nextData));
      dirty.current = true;
      if (conflicted.current) return;
      setSaveState("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => flushRef.current(), DEBOUNCE);
    },
    [setSaveState, setSignalSummary],
  );

  const addCustomItem = async (funcId: string) => {
    const name = (newTask[funcId] ?? "").trim();
    if (!name) return toast("업무 이름을 입력하세요");
    clearTimeout(timer.current);
    await flush();
    try {
      const r = await api<SignalsRecord & { summary: ReturnType<typeof summarizeSignals> }>("/api/signals/items", {
        method: "POST",
        json: { funcId, name },
      });
      const next: LoadedSignals = { data: normalizeSignals(r), version: r.version };
      ref.current = next;
      setLoaded(next);
      setSignalSummary(r.summary);
      setNewTask((m) => ({ ...m, [funcId]: "" }));
      toast("우리 관서 업무를 추가했습니다");
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const deleteCustomItem = async (itemId: string) => {
    clearTimeout(timer.current);
    await flush();
    try {
      const r = await api<SignalsRecord & { summary: ReturnType<typeof summarizeSignals> }>(`/api/signals/items?id=${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      });
      const next: LoadedSignals = { data: normalizeSignals(r), version: r.version };
      ref.current = next;
      setLoaded(next);
      setSignalSummary(r.summary);
      toast("사용자 업무를 삭제했습니다");
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const orderedFuncs = useMemo(() => {
    const assignedSet = new Set(assignedIds);
    return [...FMAP].sort((a, b) => Number(assignedSet.has(b[0])) - Number(assignedSet.has(a[0])));
  }, [assignedIds]);

  const effectiveFilter: "mine" | "all" = filterMode ?? (assignedIds.length > 0 ? "mine" : "all");
  const visibleFuncs = useMemo(() => {
    if (effectiveFilter !== "mine" || assignedIds.length === 0) return orderedFuncs;
    const assignedSet = new Set(assignedIds);
    return orderedFuncs.filter((f) => assignedSet.has(f[0]));
  }, [assignedIds, effectiveFilter, orderedFuncs]);

  if (!loaded) {
    return (
      <>
        <PageHeader eyebrow="현장 위험 빠른 점검" title="교대·업무 전 1분 현장 위험 체크" />
        <p className="text-[14px] text-mut">불러오는 중입니다…</p>
      </>
    );
  }

  const data = loaded.data;
  const summary = summarizeSignals(data);
  const issueCount = summary.counts[1] + summary.counts[2];
  const briefingText = signalBriefingText(data, meta ?? undefined);
  const fullSummaryText = signalsText(data, meta ?? undefined);
  const summaryText = summaryTab === "briefing" ? briefingText : fullSummaryText;
  const assignedSet = new Set(assignedIds);
  const lvRole = meta?.lv ? LVROLE[meta.lv] : "";

  const renderedSections = visibleFuncs
    .map((f) => {
      const allItems = signalItemsForFunc(data, f[0]);
      const filteredItems = onlyIssues
        ? allItems.filter((item) => {
            const st = data.fm[item.id]?.st ?? -1;
            return st === 1 || st === 2;
          })
        : allItems;
      return { func: f, items: filteredItems, counts: funcSignalCounts(data, f[0]) };
    })
    .filter((sec) => !onlyIssues || sec.items.length > 0);

  return (
    <>
      <PageHeader
        eyebrow="현장 위험 빠른 점검"
        title="교대·업무 전 1분 현장 위험 체크"
        lead="내 담당 업무에서 괜찮음·빈틈 있음·바로 손봐야 함만 빠르게 눌러 주세요. 문제가 있는 업무만 위험 사유와 다음 할 일을 남기고 6·10장 정밀진단으로 이관합니다."
      />

      <div className="space-y-5">
        <div className="rounded-xl border border-accent/25 bg-accent-soft/30 px-4 py-2.5 text-[13px] text-ink">
          <span className="font-semibold text-accent">1분 활용 흐름</span>
          <span className="mx-2 text-mut">|</span>
          <span>① 내 관·국 업무 1분 체크 → ② 빈틈·긴급만 메모 후 6·10장 이관 → ③ 대시보드 TOP 5·관서 취합 자동 반영</span>
        </div>

        <StatGrid>
          <Stat
            label="점검한 업무"
            value={`${summary.set}/${summary.total}`}
            sub={summary.unset ? `미점검 ${summary.unset}개` : "모두 점검"}
          />
          <Stat
            label={
              <span className="inline-flex items-center gap-1.5">
                <SignalDot st={2} />
                바로 손봐야 함
              </span>
            }
            value={`${summary.counts[2]}개`}
            sub={summary.counts[2] ? "먼저 조치" : "없음"}
            tone={summary.counts[2] ? "bad" : undefined}
          />
          <Stat
            label={
              <span className="inline-flex items-center gap-1.5">
                <SignalDot st={1} />
                빈틈 있음
              </span>
            }
            value={`${summary.counts[1]}개`}
            tone={summary.counts[1] ? "warn" : undefined}
          />
          <Stat
            label={
              <span className="inline-flex items-center gap-1.5">
                <SignalDot st={0} />
                괜찮음
              </span>
            }
            value={`${summary.counts[0]}개`}
            tone={summary.counts[0] ? "ok" : undefined}
          />
        </StatGrid>

        <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(15,34,56,.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {assignedIds.length > 0 ? (
                <div role="group" aria-label="담당 기능 필터" className="inline-flex overflow-hidden rounded-lg border border-line bg-surface-2">
                  <button
                    type="button"
                    aria-pressed={effectiveFilter === "mine"}
                    onClick={() => setFilterMode("mine")}
                    className={cx(
                      "border-r border-line px-3 py-1.5 text-[13px] font-semibold transition",
                      effectiveFilter === "mine" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                    )}
                  >
                    내 담당 기능만 ({assignedIds.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={effectiveFilter === "all"}
                    onClick={() => setFilterMode("all")}
                    className={cx(
                      "px-3 py-1.5 text-[13px] font-semibold transition",
                      effectiveFilter === "all" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                    )}
                  >
                    전체 {FMAP.length}개 기능
                  </button>
                </div>
              ) : (
                <Link href="/settings" className="text-[13px] font-semibold text-accent hover:underline">
                  소속·담당 기능 설정하기 →
                </Link>
              )}

              <div role="group" aria-label="점검 상태 필터" className="inline-flex overflow-hidden rounded-lg border border-line bg-surface-2">
                <button
                  type="button"
                  aria-pressed={!onlyIssues}
                  onClick={() => setOnlyIssues(false)}
                  className={cx(
                    "border-r border-line px-3 py-1.5 text-[13px] font-semibold transition",
                    !onlyIssues ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                  )}
                >
                  전체 업무
                </button>
                <button
                  type="button"
                  aria-pressed={onlyIssues}
                  onClick={() => setOnlyIssues(true)}
                  className={cx(
                    "px-3 py-1.5 text-[13px] font-semibold transition",
                    onlyIssues ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                  )}
                >
                  빈틈·긴급만 ({issueCount})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[13px]">
              <Link href="/org" className="font-semibold text-mut hover:text-accent hover:underline">
                조직구성도 →
              </Link>
              <Link href="/settings" className="font-semibold text-mut hover:text-accent hover:underline">
                소속 설정 →
              </Link>
            </div>
          </div>

          <p className="mt-2 text-[12px] text-mut">
            {FUNCTION_BASIS_NOTE}
            {lvRole && (
              <>
                {" · "}
                <b className="text-ink">{meta?.lv} 기준:</b> {lvRole}
              </>
            )}
          </p>
        </div>

        {renderedSections.length === 0 ? (
          <Card title="표시할 빈틈·긴급 업무가 없습니다">
            <div className="flex flex-wrap items-center justify-between gap-3 text-[14px] text-mut">
              <p>현재 빈틈·긴급으로 표시된 업무가 없습니다. 전체 업무 목록에서 상태를 체크해 주세요.</p>
              <Button variant="ghost" size="sm" onClick={() => setOnlyIssues(false)}>
                전체 업무 보기
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {renderedSections.map(({ func: f, items, counts: c }) => {
              const isOpen = onlyIssues || !!openFunc[f[0]];
              return (
                <section key={f[0]} id={`fmf-${f[0]}`} className="scroll-mt-20 rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,34,56,.04)]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFunc((prev) => ({ ...prev, [f[0]]: !prev[f[0]] }))}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                  >
                    <span className="flex items-center gap-2 text-[16px] font-semibold text-ink">
                      <span className={cx("text-mut transition", isOpen && "rotate-90")}>›</span>
                      {f[1]}
                      {assignedSet.has(f[0]) && <Pill tone="ok">담당 기능</Pill>}
                    </span>
                    <span className="flex flex-wrap items-center gap-2 text-[13px] text-mut">
                      {c[2] > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-bad">
                          <SignalDot st={2} />
                          {c[2]}
                        </span>
                      )}
                      {c[1] > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-warn">
                          <SignalDot st={1} />
                          {c[1]}
                        </span>
                      )}
                      {c[0] > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold text-ok">
                          <SignalDot st={0} />
                          {c[0]}
                        </span>
                      )}
                      {c[3] > 0 && <span>미점검 {c[3]}</span>}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-2.5 border-t border-line px-5 py-4">
                      {items.map((item) => {
                        const e = data.fm[item.id] ?? { who: "", st: -1 as SignalStatus, rk: "", nx: "" };
                        const isIssue = e.st === 1 || e.st === 2;
                        const showDetails = isIssue || Boolean(e.who || e.rk || e.nx);
                        const funcRiskPresets = riskPresetsForFunc(f[0]);
                        const funcActionPresets = actionPresetsForFunc(f[0]);
                        const activeRiskParts = e.rk
                          .split(",")
                          .map((part) => part.trim())
                          .filter(Boolean);
                        const activeActionParts = e.nx
                          .split(",")
                          .map((part) => part.trim())
                          .filter(Boolean);

                        return (
                          <div key={item.id} className="rounded-lg border border-line bg-surface-2 px-4 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[15px] font-semibold text-ink">{item.name}</span>
                                {item.custom && (
                                  <ConfirmButton size="sm" confirmLabel="한 번 더 누르면 삭제" onConfirm={() => deleteCustomItem(item.id)}>
                                    삭제
                                  </ConfirmButton>
                                )}
                              </div>

                              <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${item.name} 상태 선택`}>
                                {([0, 1, 2] as const).map((st) => {
                                  const on = e.st === st;
                                  const activeStyle =
                                    st === 0
                                      ? "border-ok bg-ok-soft text-ok"
                                      : st === 1
                                        ? "border-warn bg-warn-soft text-warn"
                                        : "border-bad bg-bad-soft text-bad";
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      aria-pressed={on}
                                      onClick={() => updateEntry(item.id, { st: on ? -1 : st })}
                                      className={cx(
                                        "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition",
                                        on ? activeStyle : "border-line bg-surface text-ink hover:border-accent",
                                      )}
                                    >
                                      <SignalDot st={st} />
                                      {SIGNAL_LABELS[st]}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {showDetails && (
                              <div
                                className={cx(
                                  "mt-3 rounded-lg border bg-surface p-3.5",
                                  e.st === 2 ? "border-bad/40" : e.st === 1 ? "border-warn/40" : "border-line",
                                )}
                              >
                                <div className="mb-3 space-y-2.5">
                                  <div>
                                    <p className="mb-1.5 text-[12px] font-semibold text-mut">{f[1]} 단골 위험 빠른 선택</p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {funcRiskPresets.map((preset) => {
                                        const picked = activeRiskParts.includes(preset);
                                        return (
                                          <button
                                            key={preset}
                                            type="button"
                                            aria-pressed={picked}
                                            onClick={() => updateEntry(item.id, { rk: toggleChipText(e.rk, preset) })}
                                            className={cx(
                                              "rounded-full border px-2.5 py-1 text-[12px] font-medium transition",
                                              picked
                                                ? "border-accent bg-accent-soft text-accent"
                                                : "border-line bg-surface-2 text-ink hover:border-accent",
                                            )}
                                          >
                                            {picked ? `✓ ${preset}` : `+ ${preset}`}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  <div>
                                    <p className="mb-1.5 text-[12px] font-semibold text-mut">현장 조치(다음 할 일) 빠른 선택</p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {funcActionPresets.map((preset) => {
                                        const picked = activeActionParts.includes(preset);
                                        return (
                                          <button
                                            key={preset}
                                            type="button"
                                            aria-pressed={picked}
                                            onClick={() => updateEntry(item.id, { nx: toggleChipText(e.nx, preset) })}
                                            className={cx(
                                              "rounded-full border px-2.5 py-1 text-[12px] font-medium transition",
                                              picked
                                                ? "border-ok bg-ok-soft text-ok"
                                                : "border-line bg-surface-2 text-ink hover:border-ok",
                                            )}
                                          >
                                            {picked ? `✓ ${preset}` : `+ ${preset}`}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>

                                <div className="grid gap-3 md:grid-cols-3">
                                  <Field label="무엇이 위험한가">
                                    {(id) => (
                                      <input
                                        id={id}
                                        className="field"
                                        value={e.rk}
                                        placeholder="위 위험 칩을 누르거나 간단히 입력"
                                        onChange={(ev) => updateEntry(item.id, { rk: ev.target.value })}
                                      />
                                    )}
                                  </Field>
                                  <Field label="다음에 할 일">
                                    {(id) => (
                                      <input
                                        id={id}
                                        className="field"
                                        value={e.nx}
                                        placeholder="위 조치 칩을 누르거나 간단히 입력"
                                        onChange={(ev) => updateEntry(item.id, { nx: ev.target.value })}
                                      />
                                    )}
                                  </Field>
                                  <Field label="담당(직위·팀)">
                                    {(id) => (
                                      <input
                                        id={id}
                                        className="field"
                                        value={e.who}
                                        placeholder="직위 또는 팀"
                                        onChange={(ev) => updateEntry(item.id, { who: ev.target.value })}
                                      />
                                    )}
                                  </Field>
                                </div>

                                {(isIssue || item.chapters.length > 0) && (
                                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-[12px]">
                                    {isIssue && (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-medium text-mut">원클릭 이관</span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void transferWorkflow({
                                              kind: "signal_to_ch10",
                                              funcName: f[1],
                                              taskName: item.name,
                                              owner: e.who || meta?.dept || meta?.fn,
                                              note: [e.rk, e.nx].filter(Boolean).join(" / "),
                                              riskP: e.st === 2 ? 4 : 3,
                                              riskS: e.st === 2 ? 4 : 3,
                                            })
                                          }
                                          className="inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent-soft px-2 py-1 font-medium text-accent transition hover:border-accent"
                                        >
                                          → 10장(위험 우선순위)
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void transferWorkflow({
                                              kind: "signal_to_ch06",
                                              funcName: f[1],
                                              taskName: item.name,
                                              owner: e.who || meta?.dept || meta?.fn,
                                              nextAction: e.nx || e.rk,
                                            })
                                          }
                                          className="inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent-soft px-2 py-1 font-medium text-accent transition hover:border-accent"
                                        >
                                          → 6장(개선 목표)
                                        </button>
                                      </div>
                                    )}

                                    {item.chapters.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-medium text-mut">도움 도구</span>
                                        {item.chapters.map((ch) => (
                                          <Link
                                            key={ch}
                                            href={`/chapters/${ch}`}
                                            title={`${ch}장 ${CHAPTERS[ch - 1]?.title ?? ""}`}
                                            className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-2 px-2 py-1 font-medium text-ink transition hover:border-accent hover:text-accent"
                                          >
                                            <span>{TOOLN[String(ch)] ?? `${ch}장`}</span>
                                            <span className="text-[11px] text-mut">{ch}장</span>
                                          </Link>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {!onlyIssues && (
                        <form
                          className="flex flex-wrap items-center gap-2 pt-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            addCustomItem(f[0]);
                          }}
                        >
                          <input
                            className="field max-w-xs"
                            value={newTask[f[0]] ?? ""}
                            placeholder="우리 관서 업무 추가"
                            aria-label={`${f[1]} 업무 추가`}
                            onChange={(e) => setNewTask((m) => ({ ...m, [f[0]]: e.target.value }))}
                          />
                          <Button type="submit" variant="ghost" size="sm">
                            추가
                          </Button>
                        </form>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        <Card
          title="교대·팀 회의 1분 안전 브리핑"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="요약 형식 선택" className="inline-flex overflow-hidden rounded-lg border border-line bg-surface-2">
                <button
                  type="button"
                  aria-pressed={summaryTab === "briefing"}
                  onClick={() => setSummaryTab("briefing")}
                  className={cx(
                    "border-r border-line px-2.5 py-1 text-[12px] font-semibold transition",
                    summaryTab === "briefing" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                  )}
                >
                  1분 브리핑
                </button>
                <button
                  type="button"
                  aria-pressed={summaryTab === "full"}
                  onClick={() => setSummaryTab("full")}
                  className={cx(
                    "px-2.5 py-1 text-[12px] font-semibold transition",
                    summaryTab === "full" ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                  )}
                >
                  전체 점검 요약
                </button>
              </div>
              <CopyButton text={summaryText} label={summaryTab === "briefing" ? "브리핑 복사" : "요약 복사"} />
            </div>
          }
        >
          <Output text={summaryText} />
          <p className="mt-2 text-[12px] text-mut">담당 직위·위험 내용은 내부 정보입니다. 공유 전에 확인하세요.</p>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-[13px]">
            <Link href="/" className="rounded-lg border border-line bg-surface-2 px-3 py-1.5 font-semibold text-ink transition hover:border-accent hover:text-accent">
              대시보드 TOP 5 확인 →
            </Link>
            <Link href="/chapters/10" className="rounded-lg border border-line bg-surface-2 px-3 py-1.5 font-semibold text-ink transition hover:border-accent hover:text-accent">
              10장 위험 우선순위 정밀진단 →
            </Link>
            <Link href="/chapters/6" className="rounded-lg border border-line bg-surface-2 px-3 py-1.5 font-semibold text-ink transition hover:border-accent hover:text-accent">
              6장 개선 목표 수립 →
            </Link>
            <Link href="/aggregate" className="rounded-lg border border-line bg-surface-2 px-3 py-1.5 font-semibold text-ink transition hover:border-accent hover:text-accent">
              관서별 취합·비교 →
            </Link>
          </div>
        </Card>
      </div>
    </>
  );
}
