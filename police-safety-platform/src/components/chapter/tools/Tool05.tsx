"use client";
import { BIZ5, CYC5, EL5, N5, averages5, bizMessage5, ch05, cycleMessage5, grade5, lowest5, snapshot5, type Ch5Data } from "@/domain/chapters/ch05";
import { today } from "@/domain/chapters/types";
import { useChapter } from "@/hooks/useChapter";
import { useWorkspace } from "@/stores/workspace";
import { toast } from "@/stores/toast";
import { Radar } from "@/components/charts/Radar";
import { Accordion, Bar, Button, Card, Chip, CopyButton, Note, Pill, Score5, SourceNote, Stat, StatGrid } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { BeginnerHelp } from "../BeginnerHelp";

const set = <T,>(a: T[], i: number, v: T) => a.map((x, k) => (k === i ? v : x));

export function Tool05() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch5Data>(5);
  const metaDate = useWorkspace((s) => s.meta?.date);
  if (!d) return <div className="h-96 animate-pulse rounded-xl bg-line/40" />;
  const a = averages5(d),
    H = d.hist,
    pv = H.length ? H[H.length - 1] : null,
    n = d.a.filter(Boolean).length,
    got = a.filter(Boolean),
    tot = got.length ? got.reduce((x, y) => x + y, 0) / got.length : null,
    lo = lowest5(a);

  const stats = (
    <StatGrid>
      <Stat label="전체 평균" value={tot == null ? "–" : tot.toFixed(2)} sub={tot == null ? `${n}/${N5}문항` : grade5(tot, cfg)[1]} tone={tot == null ? undefined : grade5(tot, cfg)[0]} />
      <Stat label="갭(가장 낮은 요소)" value={lo.length ? EL5[lo[0].i].s : "–"} sub={lo.length ? lo[0].v.toFixed(1) + "점" : "미입력"} tone={lo.length ? "bad" : undefined} />
      <Stat label="검토 주기" value={`${d.cyc.filter(Boolean).length}/6`} sub="단계 완료" />
      <Stat label="경영 방식 통합" value={`${d.biz.filter(Boolean).length}/7`} sub="항목 충족" />
    </StatGrid>
  );

  const main = (
    <>
      <BeginnerHelp
        note="우리 관서·부서의 안전관리가 ‘개인 주의’ 수준인지 ‘조직 체계(SMS)’ 수준인지 1~5점으로 가늠해 보는 도구입니다. 잘 모를 때는 먼저 ‘예시 불러오기’를 눌러 보세요."
        terms={[
          { term: "SMS (안전관리시스템)", desc: "개인 실수 탓만 하지 않고 정책·위험평가·교육·점검이 톱니바퀴처럼 맞물려 돌아가는 조직 체계입니다." },
          { term: "갭 (Gap · 격차)", desc: "여섯 요소 중 유독 점수가 낮은 약점을 뜻합니다. 가장 약한 요소 하나를 먼저 끌어올려야 전체가 무너지지 않습니다." },
          { term: "경영 방식 통합", desc: "안전 업무를 별도 곁다리 일이 아니라 관서 주요 회의·예산·성과 점검 안에 함께 넣는 것입니다." },
        ]}
        rubrics={[
          {
            title: "1~5점 채점 기준 (관서·부서 체감 기준)",
            items: [
              { score: "1점", label: "전혀 안 됨", desc: "기준·절차가 없고 사고가 난 뒤에야 임시 대응" },
              { score: "2점", label: "간헐적", desc: "담당자 개인 노력에 의존하거나 형식만 존재" },
              { score: "3점", label: "도입 중", desc: "계획·지침은 있으나 일부 팀·상황에서만 지켜짐" },
              { score: "4점", label: "운영 중", desc: "대부분의 근무에서 일상적으로 실행되고 기록됨" },
              { score: "5점", label: "정착·개선", desc: "주기적으로 점검하고 현장에서 스스로 보완까지 됨" },
            ],
          },
        ]}
      />
      <Card
        title="① 6대 핵심 요소 채점"
        desc="요소마다 5문항에 1(전혀 하지 않음)~5(정착되어 점검까지 이뤄짐)로 답하세요. 여섯 요소 중 하나라도 비면 시스템 전체가 버티지 못합니다."
        actions={
          <Button variant="ghost" size="sm" onClick={loadSample}>
            예시 불러오기
          </Button>
        }
      >
        <div className="space-y-2">
          {EL5.map((e, i) => {
            const k = d.a.slice(i * 5, i * 5 + 5).filter(Boolean).length;
            const g = grade5(a[i], cfg);
            return (
              <Accordion
                key={e.n}
                defaultOpen={i === 0}
                title={`${i + 1}. ${e.n}`}
                aside={
                  k ? (
                    <span className="flex items-center gap-1.5">
                      {a[i].toFixed(1)} <Pill tone={g[0]}>{g[1]}</Pill>
                    </span>
                  ) : (
                    "0/5"
                  )
                }
              >
                <div className="divide-y divide-line">
                  {e.q.map((q, j) => {
                    const idx = i * 5 + j;
                    return (
                      <div key={j} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[14px]">
                        <span className="min-w-0 flex-1">{q}</span>
                        <Score5 value={d.a[idx]} ariaLabel={q} onChange={(v) => update((c) => ({ ...c, a: set(c.a, idx, v) }))} />
                      </div>
                    );
                  })}
                </div>
              </Accordion>
            );
          })}
        </div>
      </Card>

      <Card title="② 진단 이력" desc="‘이번 결과를 이력에 저장’을 누르면 작성일 기준으로 쌓이고, 레이더 차트에 직전 이력이 점선으로 겹쳐 보입니다.">
        {H.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead className="text-left text-mut">
                <tr className="border-b border-line">
                  <th className="py-2 pr-2">진단일</th>
                  {EL5.map((e) => (
                    <th key={e.s} className="px-1 text-right">
                      {e.s}
                    </th>
                  ))}
                  <th className="px-1 text-right">평균</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {H.map((x, i) => {
                  const g = x.avg.filter(Boolean),
                    m = g.length ? g.reduce((p, q) => p + q, 0) / g.length : 0;
                  return (
                    <tr key={i} className="border-b border-line last:border-0">
                      <td className="py-2 pr-2 tabular-nums">{x.d}</td>
                      {x.avg.map((v, k) => (
                        <td key={k} className="px-1 text-right tabular-nums">
                          {v ? v.toFixed(1) : "–"}
                        </td>
                      ))}
                      <td className="px-1 text-right font-bold tabular-nums">{m ? m.toFixed(2) : "–"}</td>
                      <td className="text-right">
                        <Button variant="subtle" size="sm" ariaLabel={`${x.d} 이력 삭제`} onClick={() => update((c) => ({ ...c, hist: c.hist.filter((_, k) => k !== i) }))}>
                          ✕
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[14px] text-mut">저장된 이력이 없습니다.</p>
        )}
      </Card>

      <Card title="③ 안전관리 검토 주기" desc="정책 선언문·역할 문서·목표가 갖춰져야 평가 단계로 넘어갈 수 있습니다. 끝낸 단계를 누르세요.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CYC5.map((x, i) => (
            <Chip key={i} on={!!d.cyc[i]} onToggle={() => update((c) => ({ ...c, cyc: set(c.cyc, i, c.cyc[i] ? 0 : 1) }))}>
              <b>{i + 1}</b> {x}
            </Chip>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-mut">{cycleMessage5(d.cyc)}</p>
      </Card>

      <Card title="④ 일반 경영 방식과의 통합" desc="안전관리시스템은 기관의 일반 경영과 같은 형식을 쓸 때 받아들여집니다. 해당하는 것을 누르세요.">
        <div className="grid gap-2 md:grid-cols-2">
          {BIZ5.map((x, i) => (
            <Chip key={i} on={!!d.biz[i]} onToggle={() => update((c) => ({ ...c, biz: set(c.biz, i, c.biz[i] ? 0 : 1) }))}>
              {x}
            </Chip>
          ))}
        </div>
        {bizMessage5(d.biz) && <p className="mt-3 text-[13px] text-mut">{bizMessage5(d.biz)}</p>}
      </Card>
      <SourceNote>근거: 교재 제5장 6대 핵심 요소, 그림 5.4(안전관리 검토 주기), 그림 5.5(요소가 빠졌을 때의 결과), 표 5.1(일반 경영 방식의 적용), 리더십 자가 평가 질문의 구조를 따랐고 문항은 새로 썼습니다.</SourceNote>
    </>
  );

  const g0 = lo[0];
  const miss = a.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const aside = (
    <>
      <AsideTitle>결과</AsideTitle>
      <Card className="!p-3">
        <Radar labels={EL5.map((e) => e.s)} values={a} prev={pv?.avg} ariaLabel="6대 요소별 평균 레이더 차트" />
        <p className="text-center text-[12px] text-mut">
          실선 = 지금({n}/{N5}문항){pv ? ` · 점선 = 직전 이력(${pv.d})` : ""}
        </p>
      </Card>
      {!got.length ? (
        <Note>점수를 입력하면 요소별 평균과 갭이 나옵니다.</Note>
      ) : (
        <>
          <Note title="요소별 평균">
            <div className="space-y-1.5 pt-1">
              {EL5.map((e, i) => {
                const dlt = pv && a[i] && pv.avg[i] ? a[i] - pv.avg[i] : null;
                const g = grade5(a[i], cfg)[0];
                return (
                  <div key={e.s} className="grid grid-cols-[72px_1fr_64px] items-center gap-2 text-[12px]">
                    <span className="truncate">{e.s}</span>
                    <Bar pct={(a[i] / 5) * 100} tone={a[i] ? (g === "bad" ? "bad" : g === "warn" ? "warn" : "accent") : ""} />
                    <span className="text-right tabular-nums">
                      {a[i] ? a[i].toFixed(1) : "–"}
                      {dlt ? <span className={dlt > 0 ? "ml-1 text-ok" : "ml-1 text-bad"}>{dlt > 0 ? "▲" : "▼"}{Math.abs(dlt).toFixed(1)}</span> : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </Note>
          {g0 && (
            <Note tone="bad" title={`갭: ${EL5[g0.i].n} ${g0.v.toFixed(1)}점`}>
              <p>이 요소가 비면 {EL5[g0.i].g}.</p>
            </Note>
          )}
          <Note tone="warn" title="개선 우선순위">
            {lo.map((x, k) => (
              <p key={x.i}>
                <span className="text-ink">
                  {k + 1}. {EL5[x.i].n} ({x.v.toFixed(1)})
                </span>
                <br />
                {EL5[x.i].t}
              </p>
            ))}
          </Note>
          {miss.length > 0 && <Note>아직 채점하지 않은 요소: {miss.map((i) => EL5[i].s).join(", ")}. 여섯 요소를 모두 채점해야 갭 판단이 정확합니다.</Note>}
        </>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          onClick={() => {
            if (!d.a.some(Boolean)) return toast("먼저 점수를 입력하세요");
            update((c) => ({ ...c, hist: [...c.hist, snapshot5(c, metaDate || today())] }));
            toast("이력에 저장했습니다");
          }}
        >
          이번 결과를 이력에 저장
        </Button>
        <CopyButton variant="ghost" text={() => ch05.toText(d, cfg)} label="5장 결과 복사" />
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
