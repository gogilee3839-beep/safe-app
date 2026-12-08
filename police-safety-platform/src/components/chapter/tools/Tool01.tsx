"use client";
import { B1, INV, INVN, P1, QD, QN, analyze1, gapLevel, gapText, q2Comment, type Ch1Data } from "@/domain/chapters/ch01";
import { ch01 } from "@/domain/chapters/ch01";
import { useChapter } from "@/hooks/useChapter";
import { Accordion, Bar, Button, Card, CopyButton, Empty, Note, Pill, Score5, Seg, SourceNote, Stat, StatGrid, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";

const set = <T,>(a: T[], i: number, v: T) => a.map((x, k) => (k === i ? v : x));

export function Tool01() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch1Data>(1);
  if (!d) return <div className="h-96 animate-pulse rounded-xl bg-line/40" />;
  const R = analyze1(d);
  const top = R.top[0];

  const stats = (
    <StatGrid>
      <Stat label="가장 큰 브랜드 갭" value={top ? (top.v > 0 ? "+" : "") + top.v : "–"} sub={top ? B1[top.i] : `${R.gaps.length}/9 문항 입력`} tone={top ? gapLevel(top.v, cfg)[0] : undefined} />
      <Stat label="Ⅱ분면 비율" value={R.q2Ratio == null ? "–" : R.q2Ratio.toFixed(0) + "%"} sub={R.total ? `전체 ${R.total}h 중 ${R.quad[2]}h` : "업무 시간 미입력"} tone={R.q2Ratio == null ? undefined : q2Comment(R.q2Ratio, cfg)[0]} />
      <Stat label="자주 생기는 신념 충돌" value={R.belAnswered ? `${R.often.length}/6` : "–"} sub={R.belAnswered ? `가끔 ${R.some}쌍` : "미입력"} />
      <Stat label="인식 자가 점검" value={R.invPct == null ? "–" : R.invPct.toFixed(0) + "%"} sub={`${R.invAnswered}/${INVN} 문항 응답`} />
    </StatGrid>
  );

  let o = 0;
  const main = (
    <>
      <Card
        title="① 안전 브랜드 점검"
        desc="“우리 부서는 …” 문장마다 1(전혀 아니다)~5(매우 그렇다)로 두 번 답하세요. 왼쪽은 우리가 스스로 매기는 점수, 오른쪽은 다른 부서가 우리에게 줄 것 같다고 짐작하는 점수입니다."
      >
        <p className="-mt-2 mb-3 rounded-lg bg-accent-soft px-3 py-2 text-[13px] text-ink">
          💡 두 점수 모두 <b>우리가</b> 매깁니다. 오른쪽은 다른 부서의 실제 점수가 아니라 <b>우리의 짐작</b>이므로, 이 점검은 ‘우리 스스로 보는 모습’과 ‘남에게 보일 거라 생각하는 모습’의 차이를 비춥니다. 실제 생각은 다른 부서에 직접 물어 확인하세요.
        </p>
        <div className="divide-y divide-line">
          {B1.map((q, i) => {
            const s = d.self[i],
              t = d.oth[i],
              v = s && t ? s - t : null,
              lv = v != null ? gapLevel(v, cfg) : null;
            return (
              <div key={i} className="grid gap-2 py-3 md:grid-cols-[1fr_auto]">
                <p className="text-[14px]">
                  <span className="mr-1 text-mut">{i + 1}.</span>우리 부서는 {q}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5 text-[12px] text-mut">
                    우리 평가 <Score5 value={s} ariaLabel={`${i + 1}번 우리 평가 점수`} onChange={(x) => update((c) => ({ ...c, self: set(c.self, i, x) }))} />
                  </span>
                  <span className="flex items-center gap-1.5 text-[12px] text-mut">
                    타 부서 시선(추정) <Score5 value={t} ariaLabel={`${i + 1}번 타 부서 시선 추정 점수`} onChange={(x) => update((c) => ({ ...c, oth: set(c.oth, i, x) }))} />
                  </span>
                </div>
                {v != null && lv && (
                  <div className="flex items-center gap-3 md:col-span-2">
                    <div className="relative grid h-2 flex-1 grid-cols-2 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset" aria-hidden>
                      <span className="flex justify-end">{v < 0 && <i className={cx("block h-full", lv[0] === "ok" ? "bg-mut" : lv[0] === "warn" ? "bg-warn" : "bg-bad")} style={{ width: `${(Math.abs(v) / 4) * 100}%` }} />}</span>
                      <span>{v > 0 && <i className={cx("block h-full", lv[0] === "warn" ? "bg-warn" : "bg-bad")} style={{ width: `${(Math.abs(v) / 4) * 100}%` }} />}</span>
                      <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
                    </div>
                    <span className="w-36 text-right text-[12px] text-mut">
                      갭 {v > 0 ? "+" : ""}
                      {v} <Pill tone={v ? lv[0] : "ok"}>{v ? lv[1] : "일치"}</Pill>
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="② 이번 주 시간 배분" desc="업무마다 사분면과 시간을 적고, 계획했던 일인지(예상) 갑자기 생긴 일인지(돌발)도 고르세요. 위험평가·작업위험분석·비상계획 같은 예방 활동은 대개 Ⅱ분면에 속합니다.">
        {d.tasks.length ? (
          <>
            <div className="space-y-2">
              {d.tasks.map((t, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-line p-2 sm:grid-cols-[1fr_140px_90px_80px_auto]">
                  <input className="field col-span-2 sm:col-span-1" value={t.n} placeholder="업무명" aria-label={`${i + 1}번 업무명`} onChange={(e) => update((c) => ({ ...c, tasks: set(c.tasks, i, { ...t, n: e.target.value }) }))} />
                  <select className="field" value={t.q} aria-label={`${i + 1}번 사분면`} onChange={(e) => update((c) => ({ ...c, tasks: set(c.tasks, i, { ...t, q: +e.target.value }) }))}>
                    {[1, 2, 3, 4].map((q) => (
                      <option key={q} value={q}>
                        {QN[q]}
                      </option>
                    ))}
                  </select>
                  <select className="field" value={t.u} aria-label={`${i + 1}번 예상 또는 돌발`} onChange={(e) => update((c) => ({ ...c, tasks: set(c.tasks, i, { ...t, u: +e.target.value }) }))}>
                    <option value={0}>예상</option>
                    <option value={1}>돌발</option>
                  </select>
                  <input className="field" type="number" min={0} step={0.5} inputMode="decimal" placeholder="시간" value={t.h} aria-label={`${i + 1}번 시간`} onChange={(e) => update((c) => ({ ...c, tasks: set(c.tasks, i, { ...t, h: e.target.value }) }))} />
                  <Button variant="subtle" size="sm" ariaLabel={`${i + 1}번 업무 삭제`} onClick={() => update((c) => ({ ...c, tasks: c.tasks.filter((_, k) => k !== i) }))}>
                    ✕
                  </Button>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <Button variant="ghost" size="sm" onClick={() => update((c) => ({ ...c, tasks: [...c.tasks, { n: "", q: 2, u: 0, h: "" }] }))}>
                + 업무 추가
              </Button>
            </div>
            {R.total > 0 && (
              <div className="mt-4 grid grid-cols-[auto_1fr_1fr] gap-2 text-[13px]" role="img" aria-label="사분면별 시간 비중">
                <span />
                <span className="text-center font-semibold text-mut">긴급</span>
                <span className="text-center font-semibold text-mut">비긴급</span>
                {[
                  ["중요", 1, 2],
                  ["비중요", 3, 4],
                ].map(([lab, a, b]) => (
                  <div key={lab as string} className="contents">
                    <span className="self-center font-semibold text-mut [writing-mode:vertical-rl]">{lab}</span>
                    {[a as number, b as number].map((q) => (
                      <div key={q} className={cx("rounded-lg border p-3", q === 2 ? "border-accent bg-accent-soft" : "border-line bg-surface-2")}>
                        <div className="flex justify-between">
                          <b>{QN[q]}</b>
                          <span className="tabular-nums">{R.quad[q]}h</span>
                        </div>
                        <div className="my-1.5">
                          <Bar pct={(R.quad[q] / R.total) * 100} />
                        </div>
                        <small className="text-mut">
                          {((R.quad[q] / R.total) * 100).toFixed(0)}% · {QD[q]}
                        </small>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <Empty action={<Button variant="ghost" onClick={loadSample}>예시 업무 5개로 채워 보기</Button>}>이번 주에 한 업무를 적으면 사분면별 시간 비중이 계산됩니다.</Empty>
        )}
        {!d.tasks.length && (
          <div className="mt-3">
            <Button variant="ghost" size="sm" onClick={() => update((c) => ({ ...c, tasks: [{ n: "", q: 2, u: 0, h: "" }] }))}>
              + 직접 입력
            </Button>
          </div>
        )}
      </Card>

      <Card title="③ 안전과 리더십의 핵심 신념 충돌" desc="안전 담당이 추구하는 목표와 리더십이 추구하는 목표가 부딪히는 여섯 가지 지점입니다. ‘자주’를 고르면 리더십 언어로 바꿔 말하는 요령이 나옵니다.">
        <div className="space-y-3">
          {P1.map((p, i) => (
            <div key={i} className="rounded-lg border border-line p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <p className="text-[14px]">
                  <span className="block text-[12px] font-semibold text-accent">안전 쪽 목표</span>
                  {p[0]}
                </p>
                <p className="text-[14px]">
                  <span className="block text-[12px] font-semibold text-warn">리더십 쪽 목표</span>
                  {p[1]}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-mut">
                우리 기관에서 이 충돌은
                <Seg size="sm" value={d.bel[i]} unset={-1} onChange={(v) => update((c) => ({ ...c, bel: set(c.bel, i, v) }))} options={["없음", "가끔", "자주"].map((l, v) => ({ label: l, value: v }))} />
              </div>
              {d.bel[i] === 2 && <p className="mt-2 rounded-md bg-warn-soft px-3 py-2 text-[13px]">→ {p[2]}</p>}
            </div>
          ))}
        </div>
      </Card>

      <Card title="④ 안전 담당자 인식 자가 점검" desc={`안전 담당자 본인이 9개 영역 ${INVN}문항에 예·일부·아니오로 답합니다. 영역 점수는 예=2, 일부=1, 아니오=0으로 계산합니다.`}>
        <div className="space-y-2">
          {INV.map(([n, items], ai) => {
            const a = R.areas[ai];
            return (
              <Accordion key={n} defaultOpen={ai === 0} title={`${ai + 1}. ${n}`} aside={a.k ? `${a.k}/${a.t} · ${a.p!.toFixed(0)}%` : `0/${a.t}`}>
                <div className="divide-y divide-line">
                  {items.map((q) => {
                    const j = o++;
                    return (
                      <div key={j} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[14px]">
                        <span>{q}</span>
                        <Seg size="sm" value={d.inv[j]} unset={-1} onChange={(v) => update((c) => ({ ...c, inv: set(c.inv, j, v) }))} options={[["예", 2], ["일부", 1], ["아니오", 0]].map(([l, v]) => ({ label: l as string, value: v as number }))} />
                      </div>
                    );
                  })}
                </div>
              </Accordion>
            );
          })}
        </div>
      </Card>
      <SourceNote>근거: 교재 제1장 표 1.1(핵심 신념 차이), 표 1.2(안전 브랜드 점검), 표 1.3·그림 1.10(시간 관리 매트릭스), 그림 1.13(주의 분산 바퀴), 부록 1.3(안전 전문가 인식 조사표)의 구조를 따랐고 문항은 새로 썼습니다.</SourceNote>
    </>
  );

  const weak = R.areas.filter((a) => a.p != null && a.p < cfg.invWeak).sort((a, b) => a.p! - b.p!);
  const aside = (
    <>
      <AsideTitle>해석</AsideTitle>
      {!R.gaps.length && R.q2Ratio == null && !R.belAnswered && !R.invAnswered && <Note>점수를 입력하면 여기에 해석이 나타납니다.</Note>}
      {R.top.length > 0 ? (
        <Note tone={gapLevel(R.top[0].v, cfg)[0]} title="브랜드 갭이 큰 문항">
          {R.top.map((x) => (
            <p key={x.i}>
              <Pill tone={gapLevel(x.v, cfg)[0]}>{gapLevel(x.v, cfg)[1]}</Pill> <span className="text-ink">{B1[x.i]}</span> ({x.v > 0 ? "+" : ""}
              {x.v})<br />
              {gapText(x.v)}
            </p>
          ))}
        </Note>
      ) : (
        R.gaps.length > 0 && <Note tone="ok" title="입력한 문항 모두 두 시각이 같습니다." />
      )}
      {R.q2Ratio != null && (
        <Note tone={q2Comment(R.q2Ratio, cfg)[0]} title={`Ⅱ분면(계획·결정) ${R.q2Ratio.toFixed(0)}%`}>
          <p>{q2Comment(R.q2Ratio, cfg)[1]}</p>
          {R.quad[3] + R.quad[4] > 0 && <p>위임(Ⅲ)·삭제(Ⅳ) 후보 {R.quad[3] + R.quad[4]}시간: 리더십의 즉흥 지시와 업무와 무관한 일이 여기에 들어갑니다.</p>}
        </Note>
      )}
      {R.unexpRatio != null && (
        <Note tone={R.unexpRatio >= cfg.unexp ? "warn" : "ok"} title={`돌발 업무 ${R.unexpRatio.toFixed(0)}%`}>
          <p>{R.unexpRatio >= cfg.unexp ? "계획에 없던 일이 많습니다. 잦은 돌발 상황은 계획이나 변화 관리의 약점을 보여 주는 신호일 수 있습니다. 미룬 직원 요청이 있다면 지연 이유와 처리 예정일을 알려 주세요." : "계획한 일을 중심으로 시간을 쓰고 있습니다."}</p>
        </Note>
      )}
      {R.often.length > 0 ? (
        <Note tone="warn" title={`자주 부딪히는 신념 ${R.often.length}쌍`}>
          {R.often.map((i) => (
            <p key={i}>
              <span className="text-ink">
                {P1[i][0]} ↔ {P1[i][1]}
              </span>
              <br />
              {P1[i][2]}
            </p>
          ))}
        </Note>
      ) : (
        R.belAnswered > 0 && <Note tone="ok" title="‘자주’로 표시한 신념 충돌이 없습니다." />
      )}
      {R.invAnswered > 0 && R.invPct != null && (
        <Note tone={weak.length ? "warn" : "ok"} title={`인식 자가 점검 ${R.invPct.toFixed(0)}%`}>
          <div className="space-y-1.5 pt-1">
            {R.areas.map((a) => (
              <div key={a.n} className="grid grid-cols-[88px_1fr_36px] items-center gap-2 text-[12px]">
                <span className="truncate">{a.n}</span>
                <Bar pct={a.p ?? 0} tone={a.p == null ? "" : a.p < cfg.invWeak ? "warn" : "accent"} />
                <span className="text-right tabular-nums">{a.p == null ? "–" : a.p.toFixed(0) + "%"}</span>
              </div>
            ))}
          </div>
          {weak.length > 0 && (
            <p>
              {cfg.invWeak}% 미만 영역: {weak.map((a) => a.n).join(", ")}. 이 영역부터 개인 브랜드를 다듬으세요.
            </p>
          )}
        </Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch01.toText(d, cfg)} label="1장 결과 복사" />
        <span className="text-[12px] text-mut">공유 전에 내부 평가를 확인하세요.</span>
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
