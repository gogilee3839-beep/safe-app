"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHAPTER_NOS, CHAPTERS } from "@/content/chapters";
import { normalizeReport, reportToMarkdown, type PromptChapterEntry, type PromptReportData, type PromptReportRecord } from "@/domain/report";
import { api, ApiError } from "@/lib/api";
import { useConflict } from "@/stores/conflict";
import { toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Accordion, Button, Card, CopyButton, Field, Output, Pill } from "@/components/ui";

const DEBOUNCE = 500;
const pendingKey = (profileId: string) => `psp-pending-report:${profileId}`;

interface LoadedReport {
  data: PromptReportData;
  version: number;
}

export function ReportEditor() {
  const { current, meta, epoch, setSaveState } = useWorkspace();
  const profileId = current?.id;
  const [loaded, setLoaded] = useState<LoadedReport | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const ref = useRef<LoadedReport | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const inflight = useRef(false);
  const conflicted = useRef(false);
  const flushRef = useRef<() => Promise<void> | void>(() => {});
  const conflictKey = "report";

  const flush = useCallback(async () => {
    if (!profileId || !ref.current || !dirty.current || inflight.current || conflicted.current) return;
    inflight.current = true;
    dirty.current = false;
    const { data, version } = ref.current;
    setSaveState("saving");
    try {
      const saved = await api<PromptReportRecord>("/api/report", {
        method: "PUT",
        json: { ...data, version },
      });
      if (ref.current) ref.current = { ...ref.current, version: saved.version };
      localStorage.removeItem(pendingKey(profileId));
      useConflict.getState().clear(conflictKey);
      setSaveState(dirty.current ? "saving" : "saved");
    } catch (e) {
      const err = e as ApiError;
      if (err.code === "conflict") {
        const cur = (err.extra?.current ?? {}) as Partial<PromptReportRecord>;
        const serverData = normalizeReport(cur);
        const serverVersion = cur.version ?? 0;
        conflicted.current = true;
        dirty.current = true;
        setSaveState("error");
        useConflict.getState().report({
          key: conflictKey,
          label: "프롬프트 실행 보고서",
          onReload: () => {
            const next: LoadedReport = { data: serverData, version: serverVersion };
            ref.current = next;
            setLoaded(next);
            localStorage.removeItem(pendingKey(profileId));
            dirty.current = false;
            conflicted.current = false;
            setSaveState("saved");
            toast("서버의 최신 보고서로 새로고침했습니다");
          },
          onOverwrite: async () => {
            if (!ref.current) return;
            ref.current = { ...ref.current, version: serverVersion };
            conflicted.current = false;
            dirty.current = true;
            await flushRef.current();
            if (!conflicted.current) toast("내 보고서 입력으로 덮어썼습니다");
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
  }, [profileId, setSaveState]);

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
    api<PromptReportRecord>("/api/report")
      .then((r) => {
        if (!alive) return;
        let next: LoadedReport = { data: normalizeReport(r), version: r.version };
        const raw = localStorage.getItem(pendingKey(profileId));
        if (raw) {
          try {
            const p = JSON.parse(raw) as LoadedReport;
            if (p.version === r.version) {
              next = { data: normalizeReport(p.data), version: r.version };
              dirty.current = true;
            } else localStorage.removeItem(pendingKey(profileId));
          } catch {
            localStorage.removeItem(pendingKey(profileId));
          }
        }
        ref.current = next;
        setLoaded(next);
        if (dirty.current) flushRef.current();
      })
      .catch(() => toast("프롬프트 보고서를 불러오지 못했습니다"));
    return () => {
      alive = false;
    };
  }, [profileId, epoch]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (!conflicted.current) flush();
      useConflict.getState().clear(conflictKey);
    },
    [flush],
  );

  const update = useCallback(
    (fn: (d: PromptReportData) => PromptReportData) => {
      if (!ref.current) return;
      const next: LoadedReport = { ...ref.current, data: fn(ref.current.data) };
      ref.current = next;
      setLoaded(next);
      dirty.current = true;
      if (conflicted.current) return;
      setSaveState("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => flushRef.current(), DEBOUNCE);
    },
    [setSaveState],
  );

  if (!loaded) {
    return (
      <>
        <PageHeader eyebrow="기록" title="AI 개발 기록" />
        <p className="text-[14px] text-mut">불러오는 중입니다…</p>
      </>
    );
  }

  const r = loaded.data;
  const markdown = reportToMarkdown(r, meta?.date ?? "");

  const updateChapter = (no: number, key: keyof PromptChapterEntry, val: string) => {
    const k = String(no);
    update((d) => ({
      ...d,
      ch: {
        ...d.ch,
        [k]: { ...(d.ch[k] ?? { p: "", r: "", m: "" }), [key]: val },
      },
    }));
  };

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          eyebrow="개발 기록"
          title="AI 개발 기록 (프롬프트 보고서)"
          lead="※ 관서 안전진단 보고서는 ‘종합·저장’ 메뉴에서 인쇄·저장하세요. 이 화면은 플랫폼 개발·개선용 AI 프롬프트 기록장입니다."
          aside={
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => window.print()}>
                인쇄 / PDF 저장
              </Button>
              <CopyButton text={markdown} label="보고서 복사 (Markdown)" />
            </div>
          }
        />
      </div>

      <div className="space-y-6 print:hidden">
        <Card title="기본 정보">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="제목">
              {(id) => <input id={id} className="field" value={r.ti} onChange={(e) => update((d) => ({ ...d, ti: e.target.value }))} />}
            </Field>
            <Field label="제출자">
              {(id) => <input id={id} className="field" value={r.who} placeholder="이름 또는 조" onChange={(e) => update((d) => ({ ...d, who: e.target.value }))} />}
            </Field>
            <Field label="사용한 AI">
              {(id) => <input id={id} className="field" value={r.ai} onChange={(e) => update((d) => ({ ...d, ai: e.target.value }))} />}
            </Field>
            <Field label="파일명·주소">
              {(id) => <input id={id} className="field" value={r.url} placeholder="예: police-safety-platform" onChange={(e) => update((d) => ({ ...d, url: e.target.value }))} />}
            </Field>
          </div>
        </Card>

        <Card title="경찰청판 개발 기록">
          <textarea
            rows={7}
            className="field"
            aria-label="경찰청판 개발 기록"
            value={r.pol}
            onChange={(e) => update((d) => ({ ...d, pol: e.target.value }))}
          />
        </Card>

        <Card title="공통 지침">
          <textarea
            rows={10}
            className="field"
            aria-label="공통 지침"
            value={r.com}
            onChange={(e) => update((d) => ({ ...d, com: e.target.value }))}
          />
        </Card>

        <Card title="장별 프롬프트·결과·수정">
          <div className="space-y-2.5">
            {CHAPTER_NOS.map((no) => {
              const info = CHAPTERS[no - 1];
              const c = r.ch[String(no)] ?? { p: "", r: "", m: "" };
              const filled = !!(c.p.trim() || c.r.trim() || c.m.trim());
              return (
                <Accordion
                  key={no}
                  defaultOpen={no === 1}
                  title={`${no}장 ${info.title}`}
                  aside={<Pill tone={filled ? "ok" : "mut"}>{filled ? "작성됨" : "비어 있음"}</Pill>}
                >
                  <div className="space-y-3">
                    <Field label="프롬프트">
                      {(id) => (
                        <textarea
                          id={id}
                          rows={6}
                          className="field"
                          value={c.p}
                          onChange={(e) => updateChapter(no, "p", e.target.value)}
                        />
                      )}
                    </Field>
                    <Field label="결과">
                      {(id) => (
                        <textarea
                          id={id}
                          rows={4}
                          className="field"
                          value={c.r}
                          onChange={(e) => updateChapter(no, "r", e.target.value)}
                        />
                      )}
                    </Field>
                    <Field label="수정 지시와 반영">
                      {(id) => (
                        <textarea
                          id={id}
                          rows={3}
                          className="field"
                          value={c.m}
                          onChange={(e) => updateChapter(no, "m", e.target.value)}
                        />
                      )}
                    </Field>
                  </div>
                </Accordion>
              );
            })}
          </div>
        </Card>

        <Card
          title="내보내기 (Markdown)"
          actions={
            <>
              <button
                type="button"
                className="rounded-lg border border-line bg-surface px-3 py-2 text-[14px] font-semibold text-ink hover:border-accent hover:text-accent"
                onClick={() => setPreviewOpen((v) => !v)}
              >
                {previewOpen ? "미리보기 접기" : "Markdown 미리보기"}
              </button>
              <CopyButton text={markdown} label="보고서 복사 (Markdown)" />
            </>
          }
        >
          {previewOpen ? <Output text={markdown} /> : <p className="text-[14px] text-mut">버튼을 눌러 Markdown 전문을 복사하거나 미리볼 수 있습니다.</p>}
        </Card>
      </div>

      {/* 인쇄 전용 전문 뷰 (textarea 잘림 방지) */}
      <article className="hidden space-y-4 print:block">
        <header className="border-b-2 border-ink pb-3 print-avoid-break">
          <p className="text-[12px] font-semibold text-accent">프롬프트 실행 보고서</p>
          <h1 className="text-[20px] font-bold text-ink">{r.ti || "경찰 관서 안전문화 학습·진단 플랫폼"}</h1>
          <table className="mt-3 w-full border-collapse text-[12px]">
            <tbody>
              <tr className="border border-line">
                <th className="w-24 bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">제출자</th>
                <td className="px-2.5 py-1.5 text-ink">{r.who || "-"}</td>
                <th className="w-24 bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">사용 AI</th>
                <td className="px-2.5 py-1.5 text-ink">{r.ai || "-"}</td>
              </tr>
              <tr className="border border-line">
                <th className="bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">파일명·주소</th>
                <td className="px-2.5 py-1.5 text-ink">{r.url || "-"}</td>
                <th className="bg-surface-2 px-2.5 py-1.5 text-left font-semibold text-ink">작성일</th>
                <td className="px-2.5 py-1.5 text-ink">{meta?.date || "-"}</td>
              </tr>
            </tbody>
          </table>
        </header>

        {r.pol.trim() && (
          <section className="space-y-1 rounded-lg border border-line p-3 print-avoid-break">
            <h2 className="text-[14px] font-bold text-ink">경찰청판 개발 기록</h2>
            <pre className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-ink">{r.pol}</pre>
          </section>
        )}

        {r.com.trim() && (
          <section className="space-y-1 rounded-lg border border-line p-3 print-avoid-break">
            <h2 className="text-[14px] font-bold text-ink">공통 지침</h2>
            <pre className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-ink">{r.com}</pre>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-[15px] font-bold text-ink">장별 프롬프트 · 결과 · 수정</h2>
          {CHAPTER_NOS.map((no) => {
            const info = CHAPTERS[no - 1];
            const c = r.ch[String(no)];
            if (!c || (!c.p.trim() && !c.r.trim() && !c.m.trim())) return null;
            return (
              <div key={no} className="space-y-1.5 rounded-lg border border-line p-3 print-avoid-break">
                <h3 className="border-b border-line pb-1 text-[13px] font-bold text-ink">
                  {no}장 {info.title}
                </h3>
                {c.p.trim() && (
                  <div>
                    <p className="text-[11px] font-semibold text-mut">프롬프트</p>
                    <pre className="whitespace-pre-wrap font-sans text-[12px] text-ink">{c.p}</pre>
                  </div>
                )}
                {c.r.trim() && (
                  <div>
                    <p className="text-[11px] font-semibold text-mut">결과</p>
                    <pre className="whitespace-pre-wrap font-sans text-[12px] text-ink">{c.r}</pre>
                  </div>
                )}
                {c.m.trim() && (
                  <div>
                    <p className="text-[11px] font-semibold text-mut">수정 지시와 반영</p>
                    <pre className="whitespace-pre-wrap font-sans text-[12px] text-ink">{c.m}</pre>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </article>
    </>
  );
}
