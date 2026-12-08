"use client";
import { DIR4, DOWN4, DRIFT4, GK4, PC4, SM4, analyze4, ch04, newGoal, newObjective, objectiveWarnings, smartGrade, smartScore, visionNote, type Ch4Data, type Goal4, type Objective4 } from "@/domain/chapters/ch04";
import { useChapter } from "@/hooks/useChapter";
import { Button, Card, Chip, CopyButton, Note, Pill, SourceNote } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Loading, Row, Sel, Stats, Text, del, opts, set, toggle } from "./shared";

function Line({ k, v }: { k: string; v: string }) {
  return (
    <p>
      <span className="mr-1.5 rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-bold text-accent">{k}</span>
      {v.trim() ? <span className="text-ink">{v}</span> : <span>미입력</span>}
    </p>
  );
}

export function Tool04() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch4Data>(4);
  if (!d) return <Loading />;
  const R = analyze4(d);
  const setGoal = (gi: number, p: Partial<Goal4>) => update((c) => ({ ...c, goals: set(c.goals, gi, { ...c.goals[gi], ...p }) }));
  const setObj = (gi: number, oi: number, p: Partial<Objective4>) => update((c) => ({ ...c, goals: set(c.goals, gi, { ...c.goals[gi], objs: set(c.goals[gi].objs, oi, { ...c.goals[gi].objs[oi], ...p }) }) }));
  const pol = d.pc.filter(Boolean).length;

  const stats = (
    <Stats
      items={[
        ["세부 목표", R.O.length ? `${R.O.length}개` : "–", `목표 ${d.goals.filter((g) => g.t.trim()).length}개`],
        ["평균 SMART", R.avg == null ? "–" : `${R.avg.toFixed(1)}/5`, R.O.length ? `5/5 ${R.O.filter((x) => x.n === 5).length}개` : "미입력"],
        ["책임자·기한 빈칸", R.O.length ? `${R.noOwn} · ${R.noDate}` : "–", "책임자 · 기한", R.noOwn + R.noDate ? "warn" : undefined],
        ["범위 이탈 신호", `${R.dr}/3`, R.dr ? "점검 필요" : "해당 없음", R.dr ? (R.dr >= 2 ? "bad" : "warn") : undefined],
      ]}
    />
  );

  const main = (
    <>
      <Card title="① 비전 · 사명 · 안전 정책">
        <div className="space-y-3">
          <Text label="비전 — 왜: 우리가 이루려는 미래의 모습을 한 문장으로" value={d.vision} placeholder="예: 모든 경찰관이 안전하게 출동하고 안전하게 돌아오는 관서" hint={visionNote(R.words, cfg)} onChange={(v) => update((c) => ({ ...c, vision: v }))} />
          <Text area label="사명 — 무엇을: 비전을 위해 지금 하는 일" value={d.mission} onChange={(v) => update((c) => ({ ...c, mission: v }))} />
          <Text area label="안전 정책 선언문 — 짧고 기억하기 쉽게 (절차는 따로 적습니다)" value={d.policy} placeholder="예: 안전하지 않은 업무는 하지 않는다. 기관장은 이를 위한 시간과 자원을 보장한다." onChange={(v) => update((c) => ({ ...c, policy: v }))} />
          <div className="flex flex-wrap gap-2">
            {PC4.map((x, i) => (
              <Chip key={i} on={!!d.pc[i]} onToggle={() => update((c) => ({ ...c, pc: toggle(c.pc, i) }))}>
                {x}
              </Chip>
            ))}
          </div>
          <Sel label="우리가 고른 방향" value={d.dir} onChange={(v) => update((c) => ({ ...c, dir: v }))} options={opts(DIR4.map((x) => `${x[0]} — ${x[1]}`))} />
        </div>
      </Card>

      <Card title="② 목표와 세부 목표" desc="목표는 장기 방향, 세부 목표는 기한과 숫자가 있는 실행 단계입니다. 세부 목표마다 SMART 다섯 조건을 눌러 충족 여부를 표시하면 빠진 조건의 수정 힌트가 나옵니다.">
        <div className="space-y-4">
          {d.goals.map((g, gi) => (
            <div key={gi} className="space-y-3 rounded-lg border border-line p-3">
              <Row tag={`목표 ${gi + 1}`} onDelete={() => update((c) => ({ ...c, goals: c.goals.length > 1 ? del(c.goals, gi) : [newGoal()] }))} deleteLabel={`목표 ${gi + 1} 삭제`}>
                <input className="field font-medium" value={g.t} placeholder="장기 방향 — 예: 출동 안전 체계를 현장 위험 정보 중심으로 바꾼다" aria-label={`목표 ${gi + 1}`} onChange={(e) => setGoal(gi, { t: e.target.value })} />
              </Row>
              <div className="grid gap-3 md:grid-cols-[220px_1fr]">
                <Sel label="목표 성격" value={g.k} onChange={(k) => setGoal(gi, { k })} options={GK4.map((x, j): [number, string] => [j, `${x}${j ? " — 무엇을 갖출지" : " — 숫자로 잴 결과"}`])} />
                <Text label="유지 방안 — 달성한 뒤 어떻게 계속 유지할 것인가" value={g.keep} placeholder="예: 분기별 점검 회의 안건에 고정" onChange={(keep) => setGoal(gi, { keep })} />
              </div>
              {g.t.trim() && g.k === 0 && DOWN4.test(g.t) && <p className="text-[13px] text-warn">사고 건수·사고율 같은 결과 숫자만 목표로 삼으면 근무 시간 변동에 흔들리고 아차 사고를 놓칩니다. 그 결과를 만드는 활동을 세부 목표로 두세요.</p>}
              {g.objs.map((o, oi) => {
                const n = smartScore(o),
                  G = smartGrade(n),
                  w = objectiveWarnings(o);
                return (
                  <div key={oi} className="space-y-2 rounded-lg bg-surface-2 p-3">
                    <Row
                      tag={`${gi + 1}-${oi + 1}`}
                      onDelete={() => update((c) => ({ ...c, goals: set(c.goals, gi, { ...c.goals[gi], objs: c.goals[gi].objs.length > 1 ? del(c.goals[gi].objs, oi) : [newObjective()] }) }))}
                      deleteLabel="세부 목표 삭제"
                    >
                      <input className="field" value={o.t} placeholder="세부 목표 — 동사로 시작, 핵심 결과·숫자·기한 포함" aria-label={`세부 목표 ${gi + 1}-${oi + 1}`} onChange={(e) => setObj(gi, oi, { t: e.target.value })} />
                    </Row>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input className="field" value={o.o} placeholder="책임자" aria-label="책임자" onChange={(e) => setObj(gi, oi, { o: e.target.value })} />
                      <input className="field" value={o.r} placeholder="자원(예산·인력·장비)" aria-label="자원" onChange={(e) => setObj(gi, oi, { r: e.target.value })} />
                      <input className="field" type="date" value={o.d} aria-label="기한" onChange={(e) => setObj(gi, oi, { d: e.target.value })} />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {SM4.map((m, k) => (
                        <Chip key={k} on={!!o.s[k]} onToggle={() => setObj(gi, oi, { s: toggle(o.s, k) })}>
                          <b>{m[0]}</b> {m[1]}
                        </Chip>
                      ))}
                      <Chip on={!!o.lk} onToggle={() => setObj(gi, oi, { lk: o.lk ? 0 : 1 })}>
                        비전·사명 연결
                      </Chip>
                      {o.t.trim() && (
                        <Pill tone={G[0]}>
                          {n}/5 {G[1]}
                        </Pill>
                      )}
                    </div>
                    {o.t.trim() && (
                      <div className="space-y-1 text-[12px] text-mut">
                        {SM4.map((m, k) =>
                          o.s[k] ? null : (
                            <p key={k}>
                              <b className="text-ink">{m[0]}</b> {m[2]}
                            </p>
                          ),
                        )}
                        {!o.lk && (
                          <p>
                            <b className="text-ink">연결</b> 비전·사명과 이어지지 않으면 범위 이탈이 시작됩니다. 연결 근거를 확인하세요.
                          </p>
                        )}
                        {w.length > 0 && (
                          <p className="flex flex-wrap items-center gap-1">
                            자동 점검:{" "}
                            {w.map((x) => (
                              <Pill key={x} tone={x === "사고 결과 지표" ? "warn" : "mut"}>
                                {x}
                              </Pill>
                            ))}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <AddButton onClick={() => setGoal(gi, { objs: [...g.objs, newObjective()] })}>세부 목표 추가</AddButton>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <AddButton onClick={() => update((c) => ({ ...c, goals: [...c.goals, newGoal()] }))}>목표 추가</AddButton>
            {d.goals.every((g) => !g.t.trim()) && (
              <Button variant="ghost" size="sm" onClick={loadSample}>
                예시 계획 불러오기
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Card title="③ 범위 이탈 점검" desc="조준경이 총열과 어긋나면 매번 표적을 빗나가듯, 목표가 비전·사명에서 조금씩 멀어지는 신호입니다. 해당하는 것을 누르세요.">
        <div className="grid gap-2">
          {DRIFT4.map((x, i) => (
            <Chip key={i} on={!!d.drift[i]} onToggle={() => update((c) => ({ ...c, drift: toggle(c.drift, i) }))}>
              {x}
            </Chip>
          ))}
        </div>
      </Card>
      <SourceNote>근거: 교재 제4장 그림 4.1(계획 수립의 4대 핵심 활동), 그림 4.2(방향 선택), 그림 4.3(SMART), 표 4.2(세부 목표 작성 지침), 범위 이탈의 3대 원인, 부록 4.1(안전 정책 예시)·4.2(수치적·설명적 목표)의 구조를 따랐고 문구는 새로 썼습니다.</SourceNote>
    </>
  );

  const bad = R.O.filter((x) => x.n <= 2);
  const aside = (
    <>
      <AsideTitle>한 화면 개요</AsideTitle>
      {R.avg != null && (
        <Note tone={bad.length ? "bad" : R.avg >= 4 ? "ok" : "warn"} title={`세부 목표 ${R.O.length}개 · 평균 SMART ${R.avg.toFixed(1)}`}>
          {bad.length > 0 && <p>다시 쓸 세부 목표: {bad.map((x) => `${x.gi + 1}-${x.oi + 1}`).join(", ")}</p>}
          {(R.noOwn > 0 || R.noDate > 0) && (
            <p>
              책임자 없는 세부 목표 {R.noOwn}개, 기한 없는 세부 목표 {R.noDate}개. 책임과 기한이 없으면 목표는 소원에 그칩니다.
            </p>
          )}
          {R.noLink > 0 && <p>비전·사명 연결을 확인하지 않은 세부 목표 {R.noLink}개.</p>}
        </Note>
      )}
      {R.down > 0 && (
        <Note tone="warn" title={`사고 결과 숫자를 쓴 세부 목표 ${R.down}개`}>
          <p>사고율은 일이 끝난 뒤 재는 하류 지표입니다. 점검 이행, 아차 사고 보고, 위험 통제 조치 같은 상류 활동을 함께 목표로 두세요.</p>
        </Note>
      )}
      {R.noKeep > 0 && (
        <Note tone="warn" title={`유지 방안이 빈 목표 ${R.noKeep}개`}>
          <p>유지 방안 없이 달성한 목표는 금방 사라지고, 들인 자원과 사기를 잃게 됩니다.</p>
        </Note>
      )}
      {d.policy.trim() && (
        <Note tone={pol === 3 ? "ok" : "warn"} title={`안전 정책 선언문 ${pol}/3 요소`}>
          {pol < 3 && (
            <p>
              {["경영진의 헌신", "안전관리시스템의 목표", "리더십 행동과의 일치"].filter((_, i) => !d.pc[i]).join(", ")}이(가) 빠져 있습니다. 리더십이 지키지 않는 선언문은 위선으로 받아들여집니다.
            </p>
          )}
        </Note>
      )}
      {d.dir === 0 && (
        <Note tone="warn" title="방향: 규제 준수에 한정">
          <p>최소 요건 충족에 머물면 단편적인 프로그램이 됩니다. 규제를 넘어서는 목표를 하나 이상 넣어 보세요.</p>
        </Note>
      )}
      {R.dr > 0 && (
        <Note tone={R.dr >= 2 ? "bad" : "warn"} title={`범위 이탈 신호 ${R.dr}/3`}>
          <p>{R.dr >= 2 ? "계획이 비전에서 벗어나고 있습니다. 새 업무를 받을 때 줄일 업무를 함께 정하고, 계획을 글로 다시 정리하세요." : "새 프로젝트를 시작하기 전에 ‘이것이 안전 문화에 가치를 더하는가’를 먼저 물으세요."}</p>
        </Note>
      )}
      <Card className="!p-3 text-[13px]">
        <div className="space-y-1.5 text-mut">
          <Line k="비전" v={d.vision} />
          <Line k="사명" v={d.mission} />
          <Line k="정책" v={d.policy} />
          {d.goals
            .map((g, gi) => ({ g, gi }))
            .filter((x) => x.g.t.trim())
            .map(({ g, gi }) => (
              <div key={gi} className="border-l-2 border-accent pl-2">
                <p className="text-ink">
                  <b>목표 {gi + 1}</b> {g.t} <span className="text-mut">({GK4[g.k]})</span>
                </p>
                {g.objs
                  .filter((o) => o.t.trim())
                  .map((o, k) => (
                    <p key={k} className="ml-2">
                      · {o.t} <Pill tone={smartGrade(smartScore(o))[0]}>SMART {smartScore(o)}/5</Pill>
                    </p>
                  ))}
              </div>
            ))}
        </div>
      </Card>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch04.toText(d, cfg)} label="계획 문서 복사" />
        <span className="text-[12px] text-mut">기관 내부 계획이 들어 있으니 공유 전에 확인하세요.</span>
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
