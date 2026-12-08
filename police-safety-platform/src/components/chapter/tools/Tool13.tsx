"use client";
import { ME13, TG13, TQ13, TY13, ch13, doc13, importMandatory, newProblem, objectiveLine, objectiveWarnings13, okObjectives, retention13, showQuestion, verdict13, type Ch13Data, type Problem13 } from "@/domain/chapters/ch13";
import { useChapter } from "@/hooks/useChapter";
import { toast } from "@/stores/toast";
import { Bar, Button, Card, Chip, CopyButton, Empty, Note, Output, Pill, Seg, SourceNote } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Flags, Loading, Row, Sel, Stats, SubTabs, Table, Text, del, opts, set } from "./shared";

export function Tool13() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch13Data>(13);
  if (!d) return <Loading />;
  const setP = (i: number, p: Partial<Problem13>) => update((c) => ({ ...c, probs: set(c.probs, i, { ...c.probs[i], ...p }) }));
  const V = d.probs.map(verdict13);
  const VV = V.filter(Boolean);
  const nt = VV.filter((v) => v!.train).length,
    nn = VV.length - nt;
  const P = d.probs[d.sel],
    pv = P && verdict13(P);
  const flag = (arr: number[], k: number) => {
    const a = [...arr];
    while (a.length <= k) a.push(0);
    a[k] = a[k] ? 0 : 1;
    return a;
  };

  const stats = (
    <Stats
      items={[
        ["수행 문제", `${d.probs.length}개`, `판정 ${VV.length}개`],
        ["훈련 대상", `${nt}개`, "공식 훈련·연습"],
        ["훈련 아님", `${nn}개`, "피드백·장애 제거 등"],
        ["측정 가능 목표", `${okObjectives(d)}개`, d.ml.length ? `의무교육 ${d.ml.length}개 배치` : "학습 목표"],
      ]}
    />
  );

  let main: React.ReactNode;
  if (d.tab === 0) {
    main = (
      <>
        <Note>강사들은 사람들이 이미 아는 것을 가르치거나, 교육으로 풀 수 없는 문제를 교육으로 풀어 달라는 요청을 자주 받습니다. 사고 뒤 ‘재교육’부터 적지 말고 아래 질문에 답해 보세요.</Note>
        {d.probs.map((p, i) => {
          const v = V[i];
          return (
            <Card key={i}>
              <div className="space-y-3">
                <Row tag={i + 1} onDelete={() => update((c) => ({ ...c, probs: del(c.probs, i), sel: c.sel === i ? -1 : c.sel > i ? c.sel - 1 : c.sel }))} deleteLabel="문제 삭제">
                  <input className="field font-medium" value={p.t} placeholder="수행 문제 — 무엇이 기대와 다른가" aria-label="수행 문제" onChange={(e) => setP(i, { t: e.target.value })} />
                </Row>
                <Text label="누구의 문제인가(직무·대상)" value={p.who} onChange={(who) => setP(i, { who })} />
                <ol className="space-y-2">
                  {TQ13.filter(([k]) => showQuestion(p, k)).map(([k, q, h]) => (
                    <li key={k} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
                      <div>
                        <b className="text-[14px]">{q}</b>
                        <p className="text-[12px] text-mut">{h}</p>
                      </div>
                      <Seg size="sm" value={p.a[k]} unset={-1} onChange={(val) => setP(i, { a: { ...p.a, [k]: val } })} options={[{ label: "예", value: 1 }, { label: "아니오", value: 0 }]} />
                    </li>
                  ))}
                </ol>
                {v ? (
                  <Note tone={v.cls} title={v.lab}>
                    <p>{v.msg}</p>
                    <ul className="list-disc pl-5">
                      {v.rec.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </Note>
                ) : (
                  <p className="text-[13px] text-mut">질문에 답하면 판정이 나옵니다.</p>
                )}
                {v && !v.train && <Text label="비훈련 해결책 메모" value={p.nt} placeholder="예: 반사조끼 여분 비치, 점검 결과를 주간 회의에서 공유" onChange={(nt2) => setP(i, { nt: nt2 })} />}
                {v && v.train && <Button onClick={() => update((c) => ({ ...c, sel: i, tab: 1 }))}>훈련 설계로</Button>}
              </div>
            </Card>
          );
        })}
        {!d.probs.length && <Empty action={<Button variant="ghost" onClick={loadSample}>경찰 예시 불러오기</Button>}>수행 문제를 추가하세요.</Empty>}
        <AddButton onClick={() => update((c) => ({ ...c, probs: [...c.probs, newProblem()] }))}>수행 문제 추가</AddButton>
        {d.probs.length > 0 && (
          <Card title="판정 요약">
            <Table head={["문제", "판정", "다음 조치"]} rows={d.probs.map((p, i) => [`${i + 1}. ${p.t || "-"}`, V[i] ? <Pill tone={V[i]!.cls}>{V[i]!.lab}</Pill> : "-", V[i] ? V[i]!.rec[0] : "-"])} />
          </Card>
        )}
      </>
    );
  } else if (d.tab === 1) {
    const T = d.probs.map((p, i) => ({ p, i, v: V[i] })).filter((o) => o.v && o.v.train);
    const mx = P ? retention13(P) : 0;
    const sel = P ? ME13.filter((_, k) => P.me[k]) : [];
    main = (
      <>
        <Card>
          <Sel label="훈련 대상 문제" value={d.sel} onChange={(s) => update((c) => ({ ...c, sel: s }))} options={[[-1, "선택"], ...T.map((o): [number, string] => [o.i, `${o.i + 1}. ${o.p.t || "(이름 없음)"} — ${o.v!.lab.replace("훈련 대상 — ", "")}`])]} />
          {!T.length && <p className="mt-2 text-[13px] text-mut">아직 ‘훈련 대상’으로 판정된 문제가 없습니다.</p>}
        </Card>
        {P && pv && pv.train && (
          <>
            <Card title="수요 유형과 대상">
              <p className="mb-1.5 text-[13px] font-medium text-mut">수요 유형</p>
              <div className="flex flex-wrap gap-1.5">
                {TY13.map((t, k) => (
                  <Chip key={k} on={P.ty === k} onToggle={() => setP(d.sel, { ty: P.ty === k ? -1 : k })}>
                    {t}
                  </Chip>
                ))}
              </div>
              <p className="mb-1.5 mt-3 text-[13px] font-medium text-mut">대상자(여럿 선택)</p>
              <div className="flex flex-wrap gap-1.5">
                {TG13.map((t, k) => (
                  <Chip key={k} on={!!P.tg[k]} onToggle={() => setP(d.sel, { tg: flag(P.tg, k) })}>
                    {t}
                  </Chip>
                ))}
              </div>
              <div className="mt-3 space-y-2">
                {P.ty < 0 && <Note tone="warn">수요 유형을 고르세요.</Note>}
                {!P.tg.some(Boolean) && <Note tone="warn">대상자를 고르세요.</Note>}
                {!!P.tg[2] && <Note>관리자·감독자는 위험 식별, 통제 위계, 위험 평가, 사고 조사, 현장에서 교육 내용을 강화하는 법을 함께 배워야 합니다.</Note>}
              </div>
            </Card>
            <Card title="교육 방법" desc="듣기·읽기만으로는 오래 남지 않습니다. 직접 해 보고, 남에게 가르치고, 그림과 함께 시연한 뒤 바로 쓰게 할수록 기억이 오래갑니다.">
              <div className="flex flex-wrap gap-1.5">
                {ME13.map(([m, r], k) => (
                  <Chip key={m} on={!!P.me[k]} onToggle={() => setP(d.sel, { me: flag(P.me, k) })}>
                    {m} <small className="text-mut">~{r}%</small>
                  </Chip>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Bar pct={mx} tone={mx >= 50 ? "ok" : mx > 20 ? "warn" : mx ? "bad" : ""} />
                <span className="w-28 text-right text-[13px] tabular-nums">{mx ? `최고 ~${mx}%` : "방법 미선택"}</span>
              </div>
              <div className="mt-2 space-y-2">
                {sel.length > 0 && mx <= 20 && <Note tone="warn">강의·읽기·영상만으로는 오래 남지 않습니다. 실습이나 시연을 더하세요.</Note>}
                {sel.some((x) => x[0] === "이러닝") && !sel.some((x) => x[1] >= 50) && <Note tone="warn">이러닝만으로는 기술 숙련이 유지되기 어렵습니다. 강사 피드백과 대면 실습을 함께 쓰세요.</Note>}
              </div>
              <p className="mt-2 text-[12px] text-mut">%는 그림 13.1의 학습 유지 단계에 방법을 대응시킨 참고값입니다(대응은 초안).</p>
            </Card>
            <Card title="학습 목표 — 조건·행동·기준" desc="무엇을 가르칠지가 아니라 교육이 끝났을 때 학습자가 할 수 있게 될 일을 씁니다. 조건(어떤 상황에서) + 행동(눈으로 확인되는 동작) + 기준(얼마나 잘).">
              <div className="space-y-3">
                {P.obj.map((o, k) => {
                  const so = (p: Partial<typeof o>) => setP(d.sel, { obj: set(P.obj, k, { ...o, ...p }) });
                  return (
                    <div key={k} className="space-y-2 rounded-lg border border-line p-3">
                      <Row onDelete={() => setP(d.sel, { obj: del(P.obj, k) })} deleteLabel="목표 삭제">
                        <div className="grid gap-2 md:grid-cols-3">
                          <Text label="조건" value={o.c} placeholder="예: 근무 시작 전 장비를 인수할 때" onChange={(c2) => so({ c: c2 })} />
                          <Text label="행동" value={o.b} placeholder="예: 점검 순서를 말로 설명하고 점검표를 작성한다" onChange={(b) => so({ b })} />
                          <Text label="기준" value={o.s} placeholder="예: 10분 이내, 순서 틀림 없이" onChange={(s) => so({ s })} />
                        </div>
                      </Row>
                      {o.b.trim() && <p className="text-[13px] text-mut">→ {objectiveLine(o)}</p>}
                      <Flags items={objectiveWarnings13(o)} />
                    </div>
                  );
                })}
                <AddButton onClick={() => setP(d.sel, { obj: [...P.obj, { c: "", b: "", s: "" }] })}>목표 추가</AddButton>
              </div>
            </Card>
            <Card title="설계서" actions={<CopyButton text={() => doc13(P)} label="설계서 복사" />}>
              <Output text={doc13(P)} />
            </Card>
          </>
        )}
      </>
    );
  } else {
    const cnt = TY13.map((_, k) => d.ml.filter((m) => m.ty === k));
    main = (
      <>
        <Card title="기관 의무교육 불러오기" desc="교육 목록을 한 줄에 하나씩 붙여 넣으세요(엑셀에서 열 하나를 복사해도 됩니다). 이름의 낱말로 수요 유형을 추정하니 확인 후 고치세요.">
          <textarea className="field min-h-40" value={d.man} placeholder={"예:\n직장교육(정기)\n신임 경찰관 현장 적응 교육\n사격 훈련"} aria-label="교육 목록" onChange={(e) => update((c) => ({ ...c, man: e.target.value }))} />
          <div className="mt-2 flex gap-2">
            <Button
              onClick={() => {
                const n = importMandatory(d);
                update(() => n);
                toast(`${n.ml.length}개를 불러왔습니다`);
              }}
            >
              목록 불러오기
            </Button>
            {d.ml.length > 0 && (
              <Button variant="ghost" onClick={() => update((c) => ({ ...c, ml: [] }))}>
                배치 지우기
              </Button>
            )}
          </div>
        </Card>
        <Card title="수요 유형 배치">
          {d.ml.length ? (
            <div className="space-y-3">
              <div className="divide-y divide-line">
                {d.ml.map((m, i) => (
                  <div key={m.n} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-[14px]">
                    <span>{m.n}</span>
                    <select className="field max-w-64" value={m.ty} aria-label={`${m.n} 수요 유형`} onChange={(e) => update((c) => ({ ...c, ml: set(c.ml, i, { ...m, ty: +e.target.value }) }))}>
                      {opts(TY13, "미배치").map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <Table head={["수요 유형", "교육 수", "교육"]} rows={TY13.map((t, k) => [t, cnt[k].length, cnt[k].map((m) => m.n).join(", ") || <span className="text-warn">— 빈 유형</span>])} />
              {cnt.some((x) => !x.length) && <Note tone="warn">비어 있는 유형: {TY13.filter((_, k) => !cnt[k].length).join(", ")} — 의무교육이 덮지 못하는 수요입니다.</Note>}
              {d.ml.some((m) => m.ty < 0) && <Note tone="warn">미배치 {d.ml.filter((m) => m.ty < 0).length}개</Note>}
            </div>
          ) : (
            <p className="text-[13px] text-mut">불러온 목록이 없습니다.</p>
          )}
        </Card>
      </>
    );
  }

  const aside = (
    <>
      <AsideTitle>요약</AsideTitle>
      {d.probs.length ? (
        d.probs.map((p, i) => (
          <Note key={i} tone={V[i]?.cls} title={`${i + 1}. ${p.t || "(문제 미입력)"}`}>
            <p>{V[i] ? `${V[i]!.lab} → ${V[i]!.rec[0]}` : "미판정"}</p>
          </Note>
        ))
      ) : (
        <Note>수행 문제를 적고 질문에 답하면 훈련 여부를 판정합니다.</Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch13.toText(d, cfg)} label="13장 결과 복사" />
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <SubTabs tabs={["① 문제 판정", "② 훈련 설계", "③ 의무교육 배치"]} value={d.tab} onChange={(tab) => update((c) => ({ ...c, tab }))} />
      <ToolLayout stats={stats} main={main} aside={aside} />
      <SourceNote>근거: 교재 제13장 메이거의 의사결정 트리(그림 13.2), 학습 유지 기법(그림 13.1), 안전 교육 요구 유형(표 13.5), 교육 방법(표 13.6), 교육 대상(표 13.8), 결과 중심 학습 목표, 재교육 주의 사항의 구조를 따랐고 문구는 새로 썼습니다. 방법별 %와 낱말 기반 유형 추정은 초안입니다.</SourceNote>
    </div>
  );
}
