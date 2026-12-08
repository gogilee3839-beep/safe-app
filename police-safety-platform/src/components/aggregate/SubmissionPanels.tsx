"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AGG_MODE_LABELS, type AggMode, type AggregateComparison } from "@/domain/aggregate";
import { scopeLabel, unitLabel, type PublicUser } from "@/domain/auth";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/stores/toast";
import { Button, Card, Empty, Pill, Stat, StatGrid } from "@/components/ui";
import { ComparisonSection } from "./ComparisonSection";

interface LastSubmission {
  submittedAt: string;
  org: string;
}

interface ScopeView {
  mode: AggMode;
  submissions: { org: string; sido: string; ps: string; sub: string; submittedAt: string }[];
  missing: { name: string; sido: string; ps: string; sub: string; lastLoginAt: string | null }[];
  expectedUnits: number;
  comparison: AggregateComparison;
}

const fmt = (iso: string) => new Date(iso).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
const daysAgo = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);

/** 로그인 모드: 우리 관서 요약을 상급 관서에 바로 제출 */
export function SubmitCard({ user, onCopy }: { user: PublicUser; onCopy: () => void }) {
  const [last, setLast] = useState<LastSubmission | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<LastSubmission | null>("/api/submissions")
      .then(setLast)
      .catch(() => setLast(null));
  }, []);

  const submit = async () => {
    setBusy(true);
    try {
      const r = await api<LastSubmission>("/api/submissions", { method: "POST" });
      setLast(r);
      toast("상급 관서에 제출했습니다");
    } catch (e) {
      toast((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const noUnit = !user.sido;
  return (
    <Card
      title="① 상급 관서에 제출"
      desc="업무별 상태·학습 완료 수·도구 진행률 같은 요약만 보내고, 장별 입력 원본·담당자 이름·주요 위험·메모는 보내지 않습니다. 다시 제출하면 최신 것으로 바뀝니다."
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={submit} disabled={busy || noUnit}>
          {busy ? "제출 중…" : last ? "다시 제출 (최신으로 바꾸기)" : "지금 제출"}
        </Button>
        <span className="text-[14px] text-mut">
          제출 소속: <b className="text-ink">{unitLabel(user)}</b>
        </span>
      </div>
      <p className="mt-3 text-[13px]">
        {last === undefined ? (
          <span className="text-mut">제출 기록 확인 중…</span>
        ) : last ? (
          <>
            마지막 제출 <b>{fmt(last.submittedAt)}</b>
            {daysAgo(last.submittedAt) >= 30 && (
              <span className="ml-2">
                <Pill tone="warn">{daysAgo(last.submittedAt)}일 지남</Pill>
              </span>
            )}
          </>
        ) : (
          <span className="text-mut">아직 제출한 적이 없습니다.</span>
        )}
      </p>
      {noUnit && <p className="mt-2 text-[13px] text-bad">계정 소속이 정해지지 않아 제출할 수 없습니다. 관리자에게 소속 지정을 요청하세요.</p>}
      <details className="mt-4 text-[13px]">
        <summary className="cursor-pointer text-mut">시스템 밖(메신저·공문)으로 보내야 할 때</summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={onCopy}>
            취합용 문자열 복사
          </Button>
          <span className="text-mut">받는 쪽은 ‘직접 모으기’에 붙여 넣으면 됩니다.</span>
        </div>
      </details>
    </Card>
  );
}

/** 로그인 모드 관리자: 관할 제출 현황 + 자동 비교 */
export function ScopeSection({ user, start = 2 }: { user: PublicUser; start?: number }) {
  const [data, setData] = useState<ScopeView | null>(null);
  const [mode, setMode] = useState<AggMode | null>(null);

  const load = useCallback((m: AggMode | null) => {
    api<ScopeView>(`/api/submissions/scope${m ? `?mode=${m}` : ""}`)
      .then((r) => {
        setData(r);
        setMode(r.mode);
      })
      .catch((e) => toast((e as ApiError).message));
  }, []);
  useEffect(() => load(null), [load]);

  if (!data) return <Card>관할 제출 현황을 불러오는 중…</Card>;

  const submitted = data.submissions.length;
  const rate = data.expectedUnits ? Math.round((Math.min(submitted, data.expectedUnits) / data.expectedUnits) * 100) : 0;
  const stale = data.submissions.filter((s) => daysAgo(s.submittedAt) >= 30).length;

  return (
    <>
      <Card
        title={`${"①②③④⑤⑥"[start - 1]} 관할 제출 현황 · ${scopeLabel(user)}`}
        desc="관할 계정들이 ‘상급 관서에 제출’한 최신 요약이 자동으로 모입니다. 원본 입력은 볼 수 없고 요약만 봅니다."
        actions={
          <Button size="sm" variant="ghost" onClick={() => load(mode)}>
            새로 고침
          </Button>
        }
      >
        <StatGrid>
          <Stat label="제출한 관서" value={`${submitted}곳`} sub={data.expectedUnits ? `계정 기준 ${data.expectedUnits}곳 중` : "관할 계정 없음"} />
          <Stat label="제출률" value={`${rate}%`} tone={rate >= 80 ? "ok" : rate >= 50 ? "warn" : "bad"} />
          <Stat label="아직 안 낸 계정" value={`${data.missing.length}명`} tone={data.missing.length ? "warn" : "ok"} />
          <Stat label="30일 넘은 제출" value={`${stale}곳`} tone={stale ? "warn" : "ok"} />
        </StatGrid>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-[13px] font-semibold">제출한 관서</p>
            {submitted ? (
              <ul className="divide-y divide-line rounded-lg border border-line text-[13px]">
                {data.submissions.map((s) => (
                  <li key={`${s.sido}|${s.ps}|${s.sub}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span>
                      <b>{s.org}</b> <span className="text-mut">{unitLabel(s)}</span>
                    </span>
                    <span className="text-mut">
                      {fmt(s.submittedAt)} {daysAgo(s.submittedAt) >= 30 && <Pill tone="warn">오래됨</Pill>}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>아직 제출한 관서가 없습니다.</Empty>
            )}
          </div>
          <div>
            <p className="mb-2 text-[13px] font-semibold">아직 안 낸 계정</p>
            {data.missing.length ? (
              <ul className="divide-y divide-line rounded-lg border border-line text-[13px]">
                {data.missing.map((m, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span>
                      <b>{m.name}</b> <span className="text-mut">{unitLabel(m)}</span>
                    </span>
                    <span className="text-mut">{m.lastLoginAt ? `최근 로그인 ${fmt(m.lastLoginAt)}` : "로그인 기록 없음"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>
                {data.expectedUnits ? (
                  "관할 계정이 모두 제출했습니다."
                ) : (
                  <>
                    관할 계정이 없습니다. <Link href="/admin" className="text-accent underline">계정 관리</Link>에서 만들 수 있습니다.
                  </>
                )}
              </Empty>
            )}
          </div>
        </div>
        <p className="mt-3 text-[12px] text-mut">
          묶기 기준 기본값은 {AGG_MODE_LABELS[data.mode]}입니다. 제출은 독려용 참고 지표이며, 관서 평가 자료로 쓰지 마세요.
        </p>
      </Card>

      {submitted > 0 && mode && <ComparisonSection comp={data.comparison} mode={mode} onMode={(m) => load(m)} step={start + 1} />}
    </>
  );
}
