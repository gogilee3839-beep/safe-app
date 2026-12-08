"use client";
import { CX6, PD6, ST6, SW6, analyze6, ch06, lines6, newTask6, whyCandidates, whyNote, type Ch6Data, type Task6 } from "@/domain/chapters/ch06";
import { useChapter } from "@/hooks/useChapter";
import { toast } from "@/stores/toast";
import { Fishbone } from "@/components/charts/Fishbone";
import { Gantt } from "@/components/charts/Gantt";
import { Button, Card, CopyButton, Empty, Note, SourceNote, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Loading, Row, Sel, Stats, Text, del, set } from "./shared";

const SWC: Record<string, string> = { S: "border-t-ok", W: "border-t-warn", O: "border-t-accent", T: "border-t-bad" };

function choose(list: string[], v: string) {
  const l = v && !list.includes(v) ? [v, ...list] : list;
  return l;
}

export function Tool06() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch6Data>(6);
  if (!d) return <Loading />;
  const R = analyze6(d);
  const pct = R.T.length ? (R.cnt[2] / R.T.length) * 100 : null;
  const setTask = (i: number, p: Partial<Task6>) => update((c) => ({ ...c, tasks: set(c.tasks, i, { ...c.tasks[i], ...p }) }));
  const cands = whyCandidates(d);

  const stats = (
    <Stats
      items={[
        ["실행 단계", R.T.length ? `${R.T.length}개` : "–", pct == null ? "미입력" : `완료 ${pct.toFixed(0)}%`],
        ["기한 지난 미완료", R.T.length ? `${R.od.length}건` : "–", "오늘 기준", R.od.length ? "bad" : undefined],
        ["교차 전략", `${R.cx}개`, `S ${R.swn[0]} · W ${R.swn[1]} · O ${R.swn[2]} · T ${R.swn[3]}`],
        ["피쉬본 원인", `${R.fbn}개`, R.fbn ? "최다: " + R.top.n : "미입력"],
      ]}
    />
  );

  const main = (
    <>
      <Card title="① 실행계획">
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <Text label="목적 — 이 개선 활동으로 이루려는 것" value={d.pu} onChange={(v) => update((c) => ({ ...c, pu: v }))} />
            <Text label="성공의 증거 — 진전을 어떻게 알 수 있나" value={d.ev} onChange={(v) => update((c) => ({ ...c, ev: v }))} />
            <Text label="평가 과정 — 목표 달성을 어떻게 판단하나" value={d.mt} onChange={(v) => update((c) => ({ ...c, mt: v }))} />
            <Text label="소통 계획: 누가 참여하나" value={d.cm.w} onChange={(v) => update((c) => ({ ...c, cm: { ...c.cm, w: v } }))} />
            <Text label="어떤 방법으로" value={d.cm.h} onChange={(v) => update((c) => ({ ...c, cm: { ...c.cm, h: v } }))} />
            <Text label="얼마나 자주" value={d.cm.f} onChange={(v) => update((c) => ({ ...c, cm: { ...c.cm, f: v } }))} />
          </div>
          <h4 className="text-[14px] font-semibold">실행 단계</h4>
          {d.tasks.length ? (
            <div className="space-y-3">
              {d.tasks.map((t, i) => (
                <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                  <Row tag={`${i + 1}단계`} onDelete={() => update((c) => ({ ...c, tasks: del(c.tasks, i) }))} deleteLabel={`${i + 1}단계 삭제`}>
                    <input className="field font-medium" value={t.t} placeholder="실행 단계 — 어떤 조치를 할 것인가" aria-label={`${i + 1}단계 과제`} onChange={(e) => setTask(i, { t: e.target.value })} />
                  </Row>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    <Text label="담당" value={t.o} onChange={(o) => setTask(i, { o })} />
                    <Text label="시작" type="date" value={t.s} onChange={(s) => setTask(i, { s })} />
                    <Text label="종료" type="date" value={t.e} onChange={(e) => setTask(i, { e })} />
                    <Sel label="진행 상태" value={t.st} onChange={(st) => setTask(i, { st })} options={ST6.map((x, j): [number, string] => [j, x])} />
                    <Sel label="PDCA 단계" value={t.pd} onChange={(pd) => setTask(i, { pd })} options={PD6.map((x, j): [number, string] => [j, x])} />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Text label="필요 자원" value={t.r} placeholder="예산·인력·장비" onChange={(r) => setTask(i, { r })} />
                    <Text label="잠재적 장애 요인" value={t.ob} onChange={(ob) => setTask(i, { ob })} />
                  </div>
                </div>
              ))}
              <AddButton onClick={() => update((c) => ({ ...c, tasks: [...c.tasks, newTask6()] }))}>실행 단계 추가</AddButton>
            </div>
          ) : (
            <Empty
              action={
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={loadSample}>
                    예시 실행계획 불러오기
                  </Button>
                  <Button variant="ghost" onClick={() => update((c) => ({ ...c, tasks: [newTask6()] }))}>
                    직접 입력
                  </Button>
                </div>
              }
            >
              실행 단계를 추가하면 간트 차트가 그려집니다.
            </Empty>
          )}
          {R.T.length > 0 && (R.T.some((t) => t.s && t.e) ? <Gantt tasks={R.T} /> : <p className="text-[13px] text-mut">시작일과 종료일을 넣으면 간트 차트가 그려집니다.</p>)}
        </div>
      </Card>

      <Card title="② SWOT과 교차 전략" desc="내부 강점·약점과 외부 기회·위협을 한 줄에 하나씩 적으세요. 두 칸이 채워지면 교차 전략 칸이 열립니다.">
        <div className="grid gap-3 sm:grid-cols-2">
          {SW6.map(([k, n, s]) => (
            <label key={k} className={cx("block rounded-lg border border-t-4 border-line p-3 text-[13px]", SWC[k])}>
              <b>{k}</b> {n} <span className="text-mut">{s}</span>
              <textarea className="field mt-1" value={d.sw[k]} placeholder="한 줄에 하나씩" onChange={(e) => update((c) => ({ ...c, sw: { ...c.sw, [k]: e.target.value } }))} />
            </label>
          ))}
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {CX6.map(([k, a, b, label]) => {
            const A = lines6(d.sw[a]),
              B = lines6(d.sw[b]),
              on = A.length && B.length;
            return (
              <div key={k} className={cx("space-y-2 rounded-lg border border-line p-3", !on && "opacity-60")}>
                <p className="text-[13px]">
                  <b>{k}</b> {label}
                </p>
                {on ? (
                  <>
                    {d.sw.x[k].map((e, i) => {
                      const s = (p: Partial<typeof e>) => update((c) => ({ ...c, sw: { ...c.sw, x: { ...c.sw.x, [k]: set(c.sw.x[k], i, { ...e, ...p }) } } }));
                      return (
                        <Row key={i} onDelete={() => update((c) => ({ ...c, sw: { ...c.sw, x: { ...c.sw.x, [k]: del(c.sw.x[k], i) } } }))} deleteLabel="전략 삭제">
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            <select className="field" value={e.a} aria-label={`${a} 항목`} onChange={(ev) => s({ a: ev.target.value })}>
                              <option value="">선택</option>
                              {choose(A, e.a).map((x) => (
                                <option key={x} value={x}>
                                  {x.length > 22 ? x.slice(0, 22) + "…" : x}
                                </option>
                              ))}
                            </select>
                            <select className="field" value={e.b} aria-label={`${b} 항목`} onChange={(ev) => s({ b: ev.target.value })}>
                              <option value="">선택</option>
                              {choose(B, e.b).map((x) => (
                                <option key={x} value={x}>
                                  {x.length > 22 ? x.slice(0, 22) + "…" : x}
                                </option>
                              ))}
                            </select>
                            <input className="field sm:col-span-2" value={e.t} placeholder="전략 문장" aria-label={`${k} 전략`} onChange={(ev) => s({ t: ev.target.value })} />
                          </div>
                        </Row>
                      );
                    })}
                    <AddButton onClick={() => update((c) => ({ ...c, sw: { ...c.sw, x: { ...c.sw.x, [k]: [...c.sw.x[k], { a: "", b: "", t: "" }] } } }))}>전략 추가</AddButton>
                  </>
                ) : (
                  <p className="text-[12px] text-mut">
                    {SW6.find((s) => s[0] === a)![1]}과 {SW6.find((s) => s[0] === b)![1]}을 한 줄 이상 적으면 열립니다.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="③ 피쉬본(원인과 결과)" desc="머리에 해결할 문제를 적고, 범주마다 원인을 한 줄씩 적으세요. 원인이 비어 있는 범주는 자료가 부족한 영역일 수 있습니다.">
        <div className="space-y-3">
          <Text label="문제(물고기 머리)" value={d.fb.head} placeholder="예: 작업위험분석이 서류로만 남고 현장에서 쓰이지 않는다" onChange={(v) => update((c) => ({ ...c, fb: { ...c.fb, head: v } }))} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {d.fb.cats.map((k, i) => (
              <div key={i} className="space-y-1.5 rounded-lg border border-line p-2">
                <Row onDelete={() => update((c) => ({ ...c, fb: { ...c.fb, cats: del(c.fb.cats, i) } }))} deleteLabel="범주 삭제">
                  <input className="field font-semibold" value={k[0]} aria-label="원인 범주 이름" onChange={(e) => update((c) => ({ ...c, fb: { ...c.fb, cats: set(c.fb.cats, i, [e.target.value, k[1]]) } }))} />
                </Row>
                <textarea className="field" value={k[1]} placeholder="원인 — 한 줄에 하나" aria-label={`${k[0]} 원인`} onChange={(e) => update((c) => ({ ...c, fb: { ...c.fb, cats: set(c.fb.cats, i, [k[0], e.target.value]) } }))} />
              </div>
            ))}
          </div>
          <AddButton onClick={() => update((c) => ({ ...c, fb: { ...c.fb, cats: [...c.fb.cats, ["", ""]] } }))}>범주 추가</AddButton>
          <Fishbone head={d.fb.head} cats={d.fb.cats} />
        </div>
      </Card>

      <Card title="④ 5 Whys 근본 원인" desc="피쉬본의 원인 하나를 골라 ‘왜?’를 다섯 번 물으세요. 소문이 아닌 사실만 쓰고, 사람 탓이 아닌 절차·시스템을 봅니다.">
        <div className="space-y-2">
          <label className="block text-[13px] text-mut">
            출발 원인
            <select className="field mt-1" value={d.why.c} onChange={(e) => update((c) => ({ ...c, why: { ...c.why, c: e.target.value } }))}>
              <option value="">{cands.length ? "피쉬본 원인에서 고르기" : "먼저 피쉬본에 원인을 적으세요"}</option>
              {choose(cands, d.why.c).map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          {d.why.w.map((w, i) => (
            <Row key={i} tag={`왜 ${i + 1}`}>
              <input className="field" value={w} aria-label={`왜 ${i + 1}`} onChange={(e) => update((c) => ({ ...c, why: { ...c.why, w: set(c.why.w, i, e.target.value) } }))} />
            </Row>
          ))}
          <Row tag="대책">
            <div className="flex gap-2">
              <input className="field" value={d.why.fix} placeholder="근본 원인을 없앨 대책" aria-label="대책" onChange={(e) => update((c) => ({ ...c, why: { ...c.why, fix: e.target.value } }))} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (!d.why.fix.trim()) return toast("먼저 대책을 적으세요");
                  update((c) => ({ ...c, tasks: [...c.tasks, { ...newTask6(), t: c.why.fix.trim(), ob: c.why.c ? "근본 원인: " + c.why.c : "" }] }));
                  toast("실행계획에 단계로 추가했습니다");
                }}
              >
                실행계획에 추가
              </Button>
            </div>
          </Row>
          {whyNote(d) && <p className="text-[13px] text-mut">{whyNote(d)}</p>}
        </div>
      </Card>
      <SourceNote>근거: 교재 제6장 그림 6.2(PDCA), 그림 6.8(피쉬본), 그림 6.14(간트 차트), 그림 6.19(SWOT), 부록 6.1의 5 Whys 근본 원인 분석, 부록 6.5(조치 계획 양식)의 구조를 따랐습니다. 피쉬본 기본 범주는 예시이며 고칠 수 있습니다.</SourceNote>
    </>
  );

  const miss = [2, 3].filter((k) => !R.pd[k]);
  const swEmpty = SW6.filter((_, i) => !R.swn[i]).map((k) => k[1]);
  const wt = d.sw.x.WT.filter((x) => x.t.trim()).length;
  const em = R.fc.filter((x) => !x.k);
  const aside = (
    <>
      <AsideTitle>해석</AsideTitle>
      {!R.T.length && !R.swn.some(Boolean) && !R.fbn && <Note>실행 단계·SWOT·원인을 입력하면 여기에 해석이 나타납니다.</Note>}
      {R.od.length > 0 && (
        <Note tone="bad" title={`기한이 지난 미완료 ${R.od.length}건`}>
          <p>{R.od.map((t) => t.t).join(", ")} — 일정을 다시 잡거나 적어 둔 장애 요인부터 푸세요.</p>
        </Note>
      )}
      {R.bad.length > 0 && <Note tone="warn">종료일이 시작일보다 빠른 단계가 있습니다: {R.bad.map((t) => t.t).join(", ")}</Note>}
      {R.noOwn.length > 0 && <Note tone="warn">담당이 빈 단계 {R.noOwn.length}건 — 책임자가 있어야 실행됩니다.</Note>}
      {R.T.length > 0 && (
        <Note tone={miss.length ? "warn" : "ok"} title={`PDCA 분포 ${PD6.map((x, k) => `${x} ${R.pd[k]}`).join(" · ")}`}>
          <p>{miss.length ? `${miss.map((k) => PD6[k]).join("·")} 단계 과제가 없어 한 바퀴가 돌지 않습니다. 효과를 점검하고 결과에 따라 고치거나 버리는 단계를 넣으세요.` : "계획에서 조치까지 한 바퀴가 이어집니다. 효과 없는 조치는 버리고 자원을 다시 나누세요."}</p>
        </Note>
      )}
      {R.T.length > 0 && R.cnt[2] === R.T.length && !d.ev.trim() && <Note tone="warn">모든 단계가 ‘완료’지만 성공의 증거가 비어 있습니다. 서류만 채우고 실행되지 않은 ‘칸 채우기’가 아닌지 확인하세요.</Note>}
      {R.swn.some(Boolean) && (
        <>
          {swEmpty.length > 0 && <Note>SWOT 빈 칸: {swEmpty.join(", ")}</Note>}
          {!swEmpty.length && !R.cx && <Note>네 칸이 다 찼습니다. 강점×기회(SO)부터 전략을 한 줄씩 써 보세요.</Note>}
          {R.cx > 0 && !wt && R.swn[1] > 0 && R.swn[3] > 0 && <Note tone="warn">약점×위협(WT) 전략이 없습니다. 위협과 이어진 약점을 줄이는 과제를 하나 정하세요.</Note>}
        </>
      )}
      {R.fbn > 0 && (
        <Note tone="warn" title={`원인이 가장 많이 몰린 범주: ${R.top.n} (${R.top.k}개)`}>
          <p>이 가지부터 5 Whys로 근본 원인을 파고드세요.</p>
          {em.length > 0 && <p>원인이 비어 있는 범주: {em.map((x) => x.n).join(", ")} — 정말 원인이 없는지, 자료가 부족한지 확인하세요.</p>}
        </Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch06.toText(d, cfg)} label="6장 결과 복사" />
        <span className="text-[12px] text-mut">내부 약점과 원인 분석이 들어 있으니 공유 전에 확인하세요.</span>
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
