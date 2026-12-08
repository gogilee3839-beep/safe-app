"use client";
import { NCH } from "@/content/chapters";
import { AGG_MODE_LABELS, type AggMode, type AggregateComparison } from "@/domain/aggregate";
import { FMAP } from "@/domain/signal";
import { Card, CopyButton, Output, Pill, cx } from "@/components/ui";

/** ③~⑤ 기능별 비교·지원 필요·취합 결과 (직접 모은 결과와 관할 제출 현황이 같이 쓴다) */
export function ComparisonSection({ comp, mode, onMode, step = 3 }: { comp: AggregateComparison; mode: AggMode; onMode: (m: AggMode) => void; step?: number }) {
  const n = (i: number) => (step ? "①②③④⑤⑥⑦⑧"[step - 1 + i] + " " : "");
  return (
    <>
      <Card
        title={`${n(0)}기능별 비교`}
        desc="경찰서는 관할 지구대·파출소를 ‘관서별’로, 시도경찰청은 관할 경찰서를 ‘경찰서별’로, 경찰청(본청)은 ‘시도경찰청별’로 보면 됩니다."
      >
        <div role="group" aria-label="묶기 기준" className="mb-4 inline-flex overflow-hidden rounded-lg border border-line bg-surface-2">
          {(["org", "ps", "sido"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => onMode(m)}
              className={cx(
                "border-r border-line px-3 py-1.5 text-[14px] font-medium transition last:border-r-0",
                mode === m ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
              )}
            >
              {AGG_MODE_LABELS[m]}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-line bg-surface-2">
                <th className="sticky left-0 z-10 bg-surface-2 px-3 py-2.5 font-semibold text-ink">기능</th>
                {comp.columns.map((c) => (
                  <th key={c.key} className="px-3 py-2.5 font-semibold text-ink">
                    <div>{c.header}</div>
                    {c.sub && <div className="text-[11px] font-normal text-mut">{c.sub}</div>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {FMAP.map((f) => (
                <tr key={f[0]} className="hover:bg-surface-2/60">
                  <th className="sticky left-0 bg-surface px-3 py-2 font-medium text-ink">{f[1]}</th>
                  {comp.columns.map((c) => {
                    const cnt = c.byFunc[f[0]] ?? [0, 0, 0, 0];
                    const has = cnt[0] + cnt[1] + cnt[2] > 0;
                    return (
                      <td key={c.key} className="px-3 py-2">
                        {has ? (
                          <span className="inline-flex flex-wrap gap-1">
                            {cnt[2] > 0 && <Pill tone="bad">{cnt[2]}</Pill>}
                            {cnt[1] > 0 && <Pill tone="warn">{cnt[1]}</Pill>}
                            {cnt[0] > 0 && <Pill tone="ok">{cnt[0]}</Pill>}
                          </span>
                        ) : (
                          <span className="text-mut">미입력</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="bg-surface-2/70 font-medium">
                <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">학습 완료(평균)</th>
                {comp.columns.map((c) => (
                  <td key={c.key} className="px-3 py-2 tabular-nums">
                    {c.avgLearned}/{NCH}장
                  </td>
                ))}
              </tr>
              <tr className="bg-surface-2/70 font-medium">
                <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">도구 진행(평균)</th>
                {comp.columns.map((c) => (
                  <td key={c.key} className="px-3 py-2 tabular-nums">
                    {c.avgProgress}%
                  </td>
                ))}
              </tr>
              <tr className="bg-surface-2/70 font-medium">
                <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">현장 위험 점검률(평균)</th>
                {comp.columns.map((c) => (
                  <td key={c.key} className="px-3 py-2 tabular-nums text-accent">
                    {c.inspectionRate}%
                    <span className="ml-1 text-[11px] font-normal text-mut">(발굴 {c.discoveryCount}건)</span>
                  </td>
                ))}
              </tr>
              <tr className="bg-surface-2/70 font-medium">
                <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">개선·환류 도구(6·10·12장)</th>
                {comp.columns.map((c) => (
                  <td key={c.key} className="px-3 py-2 tabular-nums text-ok">
                    {c.actionToolAvg}%
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-3 space-y-1.5 text-[12px] text-mut">
          <div className="flex flex-wrap items-center gap-2">
            <span>칸의 숫자는 업무 개수입니다:</span>
            <Pill tone="bad">바로 손봐야 함</Pill>
            <Pill tone="warn">빈틈 있음</Pill>
            <Pill tone="ok">괜찮음</Pill>
          </div>
          <p>
            <b className="text-ink">과소보고 방지 안내:</b> 빨강·노랑 건수가 많다고 나쁜 관서가 아닙니다.{" "}
            <b>현장 위험 점검률</b>과 <b>개선·환류 도구(6·10·12장) 진행률</b>이 함께 높다면 위험을 숨기지 않고 솔직히 발굴해 개선으로 옮기는 건강한 안전문화 신호입니다.
          </p>
        </div>
      </Card>

      <Card title={`${n(1)}지원이 필요한 곳`}>
        {comp.funcRank.length ? (
          <ol className="list-decimal space-y-1.5 pl-5 text-[14px]">
            {comp.funcRank.map((x) => (
              <li key={x.funcId}>
                <b>{x.funcName}</b> — 바로 손봐야 함 <span className="font-semibold text-bad">{x.counts[2]}건</span> · 빈틈 있음{" "}
                <span className="font-semibold text-warn">{x.counts[1]}건</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[14px] text-mut">빈틈 있음·바로 손봐야 함으로 표시된 업무가 없습니다.</p>
        )}

        {comp.urgentItems.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <h4 className="mb-2 text-[14px] font-semibold text-ink">여러 관서에서 ‘바로 손봐야 함’인 업무</h4>
            <ol className="list-decimal space-y-1.5 pl-5 text-[14px]">
              {comp.urgentItems.slice(0, 8).map((u) => (
                <li key={u.label}>
                  <b>{u.label}</b> — {u.orgs.length}곳 <span className="text-mut">({u.orgs.join(", ")})</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <p className="mt-4 text-[12px] text-mut">
          상태는 각 관서가 스스로 판단한 값이라 관서마다 기준이 다를 수 있습니다. 위험을 많이 찾아 개선 과제(6·10·12장)로 연결할수록 성숙한 안전문화이므로, 건수만으로 관서를 평가하지 말고 지원·협의 대상을 찾는 참고 자료로 쓰세요.
        </p>
      </Card>

      <Card title={`${n(2)}취합 결과`} actions={<CopyButton text={comp.text} label="취합 결과 복사" />}>
        <Output text={comp.text} />
      </Card>
    </>
  );
}