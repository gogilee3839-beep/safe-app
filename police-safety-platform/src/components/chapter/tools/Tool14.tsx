"use client";
import { useState } from "react";
import { AI14, AS14, GI14, GR14, GS14, IMP14, PR14, PST14, SV14, ch14, deleteItem14, gapToPlan, gaps14, overall14, planWarnings, survey14, takeResponse, type Ch14Data, type Plan14 } from "@/domain/chapters/ch14";
import { CHAPTER_MODULES } from "@/domain/chapters/registry";
import { today } from "@/domain/chapters/types";
import { api } from "@/lib/api";
import { useChapter } from "@/hooks/useChapter";
import { toast } from "@/stores/toast";
import { MultiRadar } from "@/components/charts/MultiRadar";
import { Accordion, Button, Card, CopyButton, Note, Output, Pill, Seg, SourceNote } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { BeginnerHelp } from "../BeginnerHelp";
import { AddButton, Flags, Loading, Row, Sel, Stats, SubTabs, Table, Text, del, set } from "./shared";

const pct = (x: number | null) => (x == null ? "-" : Math.round(x) + "%");

export function Tool14() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch14Data>(14);
  const [impText, setImpText] = useState("");
  if (!d) return <Loading />;
  const O = overall14(d),
    G = gaps14(d, cfg);
  const setPlan = (i: number, p: Partial<Plan14>) => update((c) => ({ ...c, plan: set(c.plan, i, { ...c.plan[i], ...p }) }));

  const stats = (
    <Stats
      items={[
        ["종합", O.total == null ? "-" : `${Math.round(O.total)}%`, "세 도구 평균", O.total == null ? undefined : O.total >= cfg.low14 ? "ok" : "warn"],
        ["설문 응답", `${d.resp.length}명`, `문항 ${d.items.length}개`],
        ["갭", `${G.length}개`, `${G.filter((x) => x.k === "low").length}개 낮음`, G.length ? "warn" : undefined],
        ["실행 계획", `${d.plan.length}건`, `완료 ${d.plan.filter((x) => x.st === 2).length}건`],
      ]}
    />
  );

  let main: React.ReactNode;
  if (d.tab === 0) {
    const answered = d.items.filter((_, i) => d.cur.a[i] != null && d.cur.a[i] >= 0).length;
    const m = survey14(d, 0),
      e = survey14(d, 2),
      cnt = GR14.map((_, k) => d.resp.filter((r) => r.g === k).length);
    main = (
      <>
        <BeginnerHelp
          note="우리 관서의 안전 체계를 ‘① 직원 체감 설문 ② 원리 등급 평가 ③ 기록·현장 감사’ 세 가지 눈으로 비교해 말과 현실의 차이를 찾는 도구입니다."
          terms={[
            { term: "3원 교차 평가", desc: "설문(직원 느낌)·등급(관리자 판단)·감사(실제 문서·현장 확인) 3개를 나란히 비교해 착시를 줄입니다." },
            { term: "선행 지표", desc: "‘사고가 몇 건 났나’가 아니라 ‘점검·교육·시정을 몇 번 했나’처럼 사고를 막는 사전 활동 지표입니다." },
            { term: "갭 (Gap)", desc: "설문 점수는 높은데 감사 점수가 낮거나, 간부와 현장 직원의 체감 점수 차이가 큰 지점입니다." },
          ]}
          rubrics={[
            {
              title: "원리 등급(0~3) · 감사 판정 기준",
              items: [
                { score: "0 없음/미이행", label: "미구축", desc: "기준이나 기록이 전혀 없음" },
                { score: "1~2 일부/대체로", label: "부분 운영", desc: "일부 부서나 비정기적으로만 운영됨" },
                { score: "3 완전 이행", label: "정착", desc: "모든 관련 업무에 적용되고 근거 기록이 확인됨" },
              ],
            },
          ]}
        />
        <Card title="설문 문항(관서·부서 맞춤)" desc="문항마다 6대 원리 중 하나를 고르세요. 기본 문항은 예시이니 관서·부서 실정에 맞게 바꾸세요. 응답은 익명으로 모읍니다.">
          <div className="space-y-2">
            {d.items.map((it, i) => (
              <Row key={i} tag={i + 1} onDelete={() => update((c) => deleteItem14(c, i))} deleteLabel="문항 삭제">
                <div className="grid gap-2 sm:grid-cols-[1fr_170px]">
                  <input className="field" value={it.t} aria-label={`${i + 1}번 문항`} onChange={(ev) => update((c) => ({ ...c, items: set(c.items, i, { ...it, t: ev.target.value }) }))} />
                  <select className="field" value={it.p} aria-label="원리" onChange={(ev) => update((c) => ({ ...c, items: set(c.items, i, { ...it, p: +ev.target.value }) }))}>
                    {PR14.map((p, k) => (
                      <option key={k} value={k}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </Row>
            ))}
            <div className="flex flex-wrap gap-2">
              <AddButton onClick={() => update((c) => ({ ...c, items: [...c.items, { t: "", p: 0 }] }))}>문항 추가</AddButton>
              {!d.resp.length && (
                <Button variant="ghost" size="sm" onClick={loadSample}>
                  예시 응답·등급 불러오기
                </Button>
              )}
            </div>
          </div>
        </Card>
        <Card title={`응답 입력 — ${d.resp.length + 1}번째 응답자`}>
          <div className="mb-3 flex items-center gap-2 text-[13px] text-mut">
            직급 <Seg size="sm" value={d.cur.g} onChange={(g) => update((c) => ({ ...c, cur: { ...c.cur, g } }))} options={GR14.map((label, value) => ({ label, value }))} />
          </div>
          <div className="divide-y divide-line">
            {d.items.map((it, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                <span>
                  {i + 1}. {it.t}
                </span>
                <Seg
                  size="sm"
                  value={d.cur.a[i] ?? -1}
                  unset={-1}
                  onChange={(v) =>
                    update((c) => {
                      const a = [...c.cur.a];
                      while (a.length <= i) a.push(-1);
                      a[i] = v;
                      return { ...c, cur: { ...c.cur, a } };
                    })
                  }
                  options={SV14.map((label, value) => ({ label, value }))}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <Button
              onClick={() => {
                const n = takeResponse(d);
                if (!n) return toast("응답을 하나 이상 고르세요");
                update(() => n);
                toast(`${n.resp.length}번째 응답을 저장했습니다`);
              }}
            >
              응답 저장
            </Button>
            <span className="text-[13px] text-mut">
              {answered}/{d.items.length} 응답
            </span>
          </div>
        </Card>
        <Card title="설문 결과">
          {d.resp.length ? (
            <>
              <p className="mb-2 text-[12px] text-mut">
                응답자 {d.resp.length}명 (관리자 {cnt[0]} · 간부 {cnt[1]} · 직원 {cnt[2]}) · 점수는 ‘모름’을 빼고 전혀 0% ~ 항상 100%
              </p>
              <Table
                head={["원리", "전체", "관리자", "직원", "차이"]}
                rows={PR14.map((p, i) => {
                  const dd = m[i] != null && e[i] != null ? m[i]! - e[i]! : null;
                  return [p, pct(O.s[i]), pct(m[i]), pct(e[i]), dd == null ? "-" : Math.abs(dd) >= cfg.pg14 ? <Pill tone="warn">{(dd > 0 ? "+" : "") + Math.round(dd)}</Pill> : (dd > 0 ? "+" : "") + Math.round(dd)];
                })}
              />
              <p className="mt-2 text-[12px] text-mut">관리자 점수가 직원보다 크게 높으면 경영진이 현장을 실제보다 좋게 보고 있다는 신호입니다.</p>
              <div className="mt-2">
                <Button variant="ghost" size="sm" onClick={() => update((c) => ({ ...c, resp: c.resp.slice(0, -1) }))}>
                  마지막 응답 지우기
                </Button>
              </div>
            </>
          ) : (
            <p className="text-[13px] text-mut">저장한 응답이 없습니다.</p>
          )}
        </Card>
      </>
    );
  } else if (d.tab === 1) {
    main = (
      <>
        <Note>0 = 흔적 없음 · 1 = 일부 있으나 크게 고쳐야 함 · 2 = 대체로 갖춰짐 · 3 = 완전히 이행. 1(대부분 아니오)과 2(대부분 예)의 차이가 큽니다. 잘된 점도 찾아 인정하세요.</Note>
        {PR14.map((p, i) => {
          const gr = d.gr[i];
          const sg = (patch: Partial<typeof gr>) => update((c) => ({ ...c, gr: set(c.gr, i, { ...c.gr[i], ...patch }) }));
          return (
            <Card key={p} title={<>{i + 1}. {p} {O.g[i] != null && <Pill tone={O.g[i]! >= cfg.low14 ? "ok" : "warn"}>{pct(O.g[i])}</Pill>}</>}>
              <div className="divide-y divide-line">
                {GI14[i].map((t, k) => (
                  <div key={k} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                    <span>{t}</span>
                    <Seg size="sm" value={gr.s[k]} unset={-1} onChange={(v) => sg({ s: set(gr.s, k, v) })} options={GS14.map((label, value) => ({ label, value }))} />
                  </div>
                ))}
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <Text label="근거(문서·면담·현장)" value={gr.ev} onChange={(ev) => sg({ ev })} />
                <Text label="해당 없음 사유" value={gr.na} onChange={(na) => sg({ na })} />
              </div>
              {gr.s.includes(4) && !gr.na.trim() && (
                <div className="mt-2">
                  <Note tone="warn">‘해당 없음’을 고른 항목의 사유를 적으세요.</Note>
                </div>
              )}
            </Card>
          );
        })}
      </>
    );
  } else if (d.tab === 2) {
    main = (
      <>
        <Note>감사는 판단이 아니라 증거로 확인합니다. 문서상 완벽해도 현장에 통제되지 않은 위험이 있다면 표방 가치와 실제 신념이 다르다는 가장 강한 신호입니다.</Note>
        {PR14.map((p, i) => (
          <Card key={p} title={<>{i + 1}. {p} {O.a[i] != null && <Pill tone={O.a[i]! >= cfg.low14 ? "ok" : "warn"}>{pct(O.a[i])}</Pill>}</>}>
            <div className="space-y-3">
              {AI14.map((x, k) =>
                x[1] !== i ? null : (
                  <div key={k} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span>{x[0]}</span>
                      <Seg size="sm" value={d.au[k].s} unset={-1} onChange={(s) => update((c) => ({ ...c, au: set(c.au, k, { ...c.au[k], s }) }))} options={AS14.map((label, value) => ({ label, value }))} />
                    </div>
                    <div className="flex items-center gap-2">
                      <input className="field" value={d.au[k].ev} placeholder="이행 증거(문서명·위치·확인자)" aria-label="이행 증거" onChange={(e) => update((c) => ({ ...c, au: set(c.au, k, { ...c.au[k], ev: e.target.value }) }))} />
                      {d.au[k].s >= 2 && d.au[k].s < 4 && !d.au[k].ev.trim() && <Pill tone="warn">증거 미기재</Pill>}
                    </div>
                  </div>
                ),
              )}
            </div>
          </Card>
        ))}
      </>
    );
  } else if (d.tab === 3) {
    const best = PR14.map((p, i) => ({ p, m: O.all[i] }))
      .filter((o): o is { p: string; m: number } => o.m != null)
      .sort((x, y) => y.m - x.m)[0];
    main = (
      <>
        <Card title="6대 원리 레이더">
          <div className="grid items-center gap-4 lg:grid-cols-[1fr_1fr]">
            <MultiRadar
              labels={PR14}
              ariaLabel="6대 원리 레이더 차트"
              series={[
                { name: "설문", color: "var(--accent)", values: O.s },
                { name: "등급", color: "var(--ok)", values: O.g },
                { name: "감사", color: "var(--warn)", values: O.a },
              ]}
            />
            <Table minWidth={300} head={["원리", "설문", "등급", "감사"]} rows={PR14.map((p, i) => [p, pct(O.s[i]), pct(O.g[i]), pct(O.a[i])])} />
          </div>
        </Card>
        <Card title="갭 목록" desc={`기준(낮음 ${cfg.low14}% 미만, 출처 간 차이 ${cfg.dis14}%p 이상, 관리자–직원 인식 차이 ${cfg.pg14}%p 이상)은 교재가 아닌 초안입니다.`}>
          <div className="space-y-2">
            {G.length ? (
              G.map((x, k) => (
                <div key={k} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-2 text-[13px]">
                  <span>
                    <Pill tone={x.k === "low" ? "bad" : "warn"}>{x.k === "low" ? "낮음" : x.k === "dis" ? "출처 차이" : "인식 차이"}</Pill> {x.t}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      update((c) => ({ ...c, plan: [...c.plan, gapToPlan(x)] }));
                      toast("실행 계획에 추가했습니다");
                    }}
                  >
                    실행 계획에 추가
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-mut">{[O.s, O.g, O.a].some((v) => v.some((x) => x != null)) ? "기준을 넘는 갭이 없습니다." : "설문·등급·감사 중 하나 이상을 입력하세요."}</p>
            )}
            {best && <Note tone="ok">가장 강한 원리: {best.p}({Math.round(best.m)}%) — 잘된 점을 리더와 직원에게 알리고 인정하세요.</Note>}
          </div>
        </Card>
        <Card title="실행 계획" desc="구체적 조치·책임자·완료일·측정 방법을 적고(SMART), 평가 결과와 함께 전 직원에게 알립니다. 예산 편성 주기도 확인하세요.">
          <div className="space-y-3">
            {d.plan.length ? (
              d.plan.map((x, i) => (
                <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                  <Row tag={PR14[x.p] || "기타"} onDelete={() => update((c) => ({ ...c, plan: del(c.plan, i) }))}>
                    <input className="field font-medium" value={x.t} placeholder="조치" aria-label="조치" onChange={(e) => setPlan(i, { t: e.target.value })} />
                  </Row>
                  <div className="grid gap-2 sm:grid-cols-4">
                    <Text label="책임자" value={x.who} onChange={(who) => setPlan(i, { who })} />
                    <Text label="완료일" type="date" value={x.due} onChange={(due) => setPlan(i, { due })} />
                    <Text label="측정 방법" value={x.m} onChange={(m) => setPlan(i, { m })} />
                    <Sel label="상태" value={x.st} onChange={(st) => setPlan(i, { st })} options={PST14.map((s, k): [number, string] => [k, s])} />
                  </div>
                  <Flags items={planWarnings(x)} />
                </div>
              ))
            ) : (
              <p className="text-[13px] text-mut">갭 목록에서 ‘실행 계획에 추가’를 누르거나 직접 추가하세요.</p>
            )}
            <AddButton onClick={() => update((c) => ({ ...c, plan: [...c.plan, { p: -1, t: "", who: "", due: "", m: "", st: 0 }] }))}>직접 추가</AddButton>
          </div>
        </Card>
      </>
    );
  } else {
    const loadSelf = async () => {
      const ch: Record<string, unknown> = {};
      for (const n of Object.keys(IMP14)) {
        const r = await api<{ data: unknown; version: number }>(`/api/chapters/${n}`);
        if (r.version) ch[n] = r.data;
      }
      update((c) => ({ ...c, imp: { src: "이 앱", at: today(), ch } }));
      toast(`${Object.keys(ch).length}개 장을 불러왔습니다`);
    };
    const loadPaste = () => {
      let o: Record<string, unknown>;
      try {
        o = JSON.parse(impText);
      } catch {
        return toast("JSON 형식이 아닙니다");
      }
      const chs = (o && typeof o.ch === "object" ? o.ch : o) as Record<string, unknown>;
      const pick: Record<string, unknown> = {};
      Object.keys(IMP14).forEach((n) => {
        if (chs && chs[n] && typeof chs[n] === "object") pick[n] = chs[n];
      });
      if (!Object.keys(pick).length) return toast("1·2·9·10장 데이터를 찾지 못했습니다");
      const meta = (o.meta ?? {}) as Record<string, string>;
      update((c) => ({ ...c, imp: { src: meta.org || meta.who || "붙여 넣은 백업", at: meta.date || today(), ch: pick } }));
      toast(`${Object.keys(pick).length}개 장을 불러왔습니다`);
    };
    main = (
      <>
        <Card title="1·2·9·10장 데이터 불러오기" desc="원본 HTML의 백업 문자열(JSON)을 붙여 넣으면 그 안의 1·2·9·10장 결과만 읽어 함께 보여 줍니다. 지금 입력값은 바뀌지 않습니다. 다른 조나 다른 기기의 결과를 비교할 때 쓰세요.">
          <textarea className="field min-h-32 font-mono text-[12px]" value={impText} placeholder='{"v":1,"meta":{...},"ch":{...}}' aria-label="백업 JSON" onChange={(e) => setImpText(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button onClick={loadPaste}>불러오기</Button>
            <Button variant="ghost" onClick={() => loadSelf().catch(() => toast("불러오지 못했습니다"))}>
              이 앱에 저장된 데이터 사용
            </Button>
            {d.imp && (
              <Button variant="ghost" onClick={() => update((c) => ({ ...c, imp: null }))}>
                불러온 데이터 지우기
              </Button>
            )}
          </div>
        </Card>
        <Card title={<>불러온 결과 {d.imp && <span className="text-[13px] font-normal text-mut">— {d.imp.src} · {d.imp.at}</span>}</>}>
          {d.imp ? (
            <div className="space-y-2">
              {Object.entries(IMP14).map(([n, label]) => {
                const raw = d.imp!.ch[n];
                const m = CHAPTER_MODULES[+n];
                let t: string | null = null;
                if (raw && m) {
                  try {
                    t = m.toText(m.normalize(raw), cfg);
                  } catch {
                    t = "(이 장 데이터를 읽지 못했습니다)";
                  }
                }
                return (
                  <Accordion key={n} title={label} aside={t ? undefined : "데이터 없음"} defaultOpen={!!t}>
                    {t ? <Output text={t} /> : <p className="text-[13px] text-mut">데이터 없음</p>}
                  </Accordion>
                );
              })}
            </div>
          ) : (
            <p className="text-[13px] text-mut">불러온 데이터가 없습니다.</p>
          )}
        </Card>
      </>
    );
  }

  const aside = (
    <>
      <AsideTitle>원리별 종합</AsideTitle>
      <Card className="!p-3">
        <div className="space-y-1.5 text-[13px]">
          {PR14.map((p, i) => (
            <div key={p} className="flex items-center justify-between gap-2">
              <span>{p}</span>
              {O.all[i] == null ? <span className="text-mut">-</span> : <Pill tone={O.all[i]! >= cfg.low14 ? "ok" : "warn"}>{pct(O.all[i])}</Pill>}
            </div>
          ))}
        </div>
      </Card>
      {G.slice(0, 4).map((x, k) => (
        <Note key={k} tone={x.k === "low" ? "bad" : "warn"}>
          {x.t}
        </Note>
      ))}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch14.toText(d, cfg)} label="평가 보고서 복사" />
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <SubTabs tabs={["① 인식 설문", "② 6대 원리 등급", "③ 감사 체크리스트", "④ 결과·실행 계획", "⑤ 다른 장 불러오기"]} value={d.tab} onChange={(tab) => update((c) => ({ ...c, tab }))} />
      <ToolLayout stats={stats} main={main} aside={aside} />
      <SourceNote>근거: 교재 제14장의 6대 핵심 원리(표 14.1·그림 14.2), 평가 절차(그림 14.3), 0~3 등급 척도와 평가 워크시트, 인식 설문의 6점 응답 척도와 직급 구분, 감사 도구의 4단계 이행 수준과 이행 증거, 실행 계획과 결과 전달의 구조를 따랐고 문항은 새로 썼습니다.</SourceNote>
    </div>
  );
}
