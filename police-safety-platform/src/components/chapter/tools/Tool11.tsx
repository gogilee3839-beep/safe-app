"use client";
import { AK11, FS11, LV11, NM11, PD11, SRC11, actLabel, actName, analyze11, ch11, doneCount, emptyDay, eqItems, newFollowup, standards11, walkTooLong, weekDoc11, type Ch11Data, type Day11, type Followup11 } from "@/domain/chapters/ch11";
import { today } from "@/domain/chapters/types";
import { useChapter } from "@/hooks/useChapter";
import { toast } from "@/stores/toast";
import { Button, Card, Chip, CopyButton, Note, Output, Pill, Seg, SourceNote, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Flags, Loading, Row, Sel, Stats, SubTabs, Text, del, set } from "./shared";

const DN = ["월", "화", "수", "목", "금", "토", "일"];

export function Tool11() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch11Data>(11);
  if (!d) return <Loading />;
  const A = analyze11(d),
    T = today();
  const dd = d.days[d.date] ?? emptyDay();
  const L = eqItems(d);
  const setDay = (p: Partial<Day11>) => update((c) => ({ ...c, days: { ...c.days, [c.date]: { ...(c.days[c.date] ?? emptyDay()), ...p } } }));
  const setFu = (i: number, p: Partial<Followup11>) => update((c) => ({ ...c, fu: set(c.fu, i, { ...c.fu[i], ...p }) }));
  const toFu = (items: Followup11[]) => {
    update((c) => ({ ...c, fu: [...c.fu, ...items] }));
    toast(`${items.length}건을 후속 조치로 보냈습니다`);
  };
  const wdn = A.W.filter((day, i) => A.wd[i] && day <= T).length,
    brd = A.W.filter((day, i) => A.wd[i] && doneCount(d.days[day], "br")).length;
  const badge = (k: "br" | "oo" | "wk" | "eq") => {
    const v = doneCount(d.days[d.date], k);
    return v ? <Pill tone="ok">{k === "oo" || k === "eq" ? `${v}건` : "완료"}</Pill> : <Pill>미기록</Pill>;
  };

  const stats = (
    <Stats
      items={[
        [actName(d, "br"), `${brd}/${wdn}일`, "이번 주 지난 근무일"],
        ["빠진 칸", `${A.miss.length}개`, "이번 주", A.miss.length ? "warn" : undefined],
        ["후속 조치", `${A.open}건 진행`, A.late ? `지연 ${A.late}건` : "지연 없음", A.late ? "bad" : undefined],
        ["긍정 : 징계", `${A.pos} : ${A.neg}`, A.neg > A.pos ? "긍정을 늘리세요" : "이번 주", A.neg > A.pos ? "warn" : undefined],
      ]}
    />
  );

  const dateBar = (
    <Card className="!p-4">
      <div className="grid items-end gap-3 sm:grid-cols-[180px_220px_1fr]">
        <Text label="날짜" type="date" value={d.date} onChange={(v) => v && update((c) => ({ ...c, date: v }))} />
        <Sel label="내 계층" value={d.lv} onChange={(lv) => update((c) => ({ ...c, lv }))} options={LV11.map((l, i): [number, string] => [i, l])} />
        {d.tab === 1 && (
          <div>
            <Chip on={!!d.wkend} onToggle={() => update((c) => ({ ...c, wkend: c.wkend ? 0 : 1 }))}>
              주말 포함(교대 근무 부서)
            </Chip>
          </div>
        )}
      </div>
    </Card>
  );

  let main: React.ReactNode;
  if (d.tab === 0) {
    const pPos = +dd.pos || 0,
      pNeg = +dd.neg || 0;
    main = (
      <>
        {dateBar}
        <Card title={<>① {actName(d, "br")} {badge("br")}</>} desc="매일 같은 시각·장소에서 직속 상사가 짧게 진행합니다. 미리 준비된 대본 대신 이 구역에 맞는 주제를 고르세요.">
          <div className="space-y-3">
            <div className="grid max-w-xs grid-cols-2 gap-2">
              <Text label="참석" type="number" value={String(dd.br.att)} onChange={(v) => setDay({ br: { ...dd.br, att: +v } })} />
              <Text label="대상 인원" type="number" value={String(dd.br.tot)} onChange={(v) => setDay({ br: { ...dd.br, tot: +v } })} />
            </div>
            <Text area label="전달 사항·안전 주제" value={dd.br.msg} placeholder="예: 심야 주취자 신고 출동 시 2인 1조 원칙 재확인" onChange={(v) => setDay({ br: { ...dd.br, msg: v } })} />
            <Text area label="이전 교대에서 넘겨받은 것(작업자 우려·장비 상태·사용 중지 장비·비정상 상황)" value={dd.br.hand} onChange={(v) => setDay({ br: { ...dd.br, hand: v } })} />
            <Text area label="마무리 질문 “오늘 안전하게 일하는 데 방해되는 것이 있나요?”에 나온 문제" value={dd.br.q} placeholder="한 줄에 하나" onChange={(v) => setDay({ br: { ...dd.br, q: v } })} />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const items = dd.br.q.split("\n").map((x) => x.trim()).filter(Boolean);
                if (!items.length) return toast("마무리 질문에 나온 문제를 먼저 적으세요");
                toFu(items.map((t) => newFollowup(t, 0, d.date)));
              }}
            >
              나온 문제를 후속 조치로 보내기
            </Button>
          </div>
        </Card>
        <Card title={<>② 1:1 면담 {badge("oo")}</>} desc="상사 사무실이 아니라 직원의 작업 자리에서, 전화·메신저를 끄고 짧게 나눕니다. 사고가 났을 때만 찾아가지 말고 잘한 행동을 먼저 알아봐 주세요.">
          <div className="space-y-2">
            {dd.oo.map((x, i) => (
              <Row key={i} onDelete={() => setDay({ oo: del(dd.oo, i) })}>
                <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
                  <input className="field" value={x.w} placeholder="대상" aria-label="대상" onChange={(e) => setDay({ oo: set(dd.oo, i, { ...x, w: e.target.value }) })} />
                  <input className="field" value={x.t} placeholder="나눈 이야기·우려" aria-label="내용" onChange={(e) => setDay({ oo: set(dd.oo, i, { ...x, t: e.target.value }) })} />
                </div>
              </Row>
            ))}
            <AddButton onClick={() => setDay({ oo: [...dd.oo, { w: "", t: "" }] })}>면담 추가</AddButton>
            <div className="grid max-w-md grid-cols-2 gap-2 pt-2">
              <Text label="긍정적 접촉(칭찬·인정)" type="number" value={String(dd.pos)} onChange={(v) => setDay({ pos: +v })} />
              <Text label="징계·지적" type="number" value={String(dd.neg)} onChange={(v) => setDay({ neg: +v })} />
            </div>
            {pNeg > pPos && <Note tone="warn">오늘 징계·지적({pNeg})이 긍정적 접촉({pPos})보다 많습니다. 긍정적 접촉이 징계보다 같거나 많아야 합니다.</Note>}
          </div>
        </Card>
        <Card title={<>③ {actName(d, "wk")} {badge("wk")}</>} desc="결함을 찾아 꾸짖는 감사가 아니라 함께 보며 알아차리는 활동입니다. 리더·감독자·직원이 같이 돌고 1시간을 넘기지 않습니다.">
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
              <Text label="구역·시설" value={dd.wk.area} onChange={(v) => setDay({ wk: { ...dd.wk, area: v } })} />
              <Text label="소요 시간(분)" type="number" value={String(dd.wk.min)} onChange={(v) => setDay({ wk: { ...dd.wk, min: +v } })} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Text area label="발견 사항" value={dd.wk.find} onChange={(v) => setDay({ wk: { ...dd.wk, find: v } })} />
              <Text area label="조치" value={dd.wk.act} onChange={(v) => setDay({ wk: { ...dd.wk, act: v } })} />
            </div>
            {walkTooLong(dd.wk.min, cfg) && <Note tone="warn">{dd.wk.min}분 — 순회는 공식 감사가 아니니 1시간을 넘기지 마세요.</Note>}
            {dd.wk.find.trim() && !dd.wk.act.trim() && <Note tone="warn">발견 사항에 대한 조치가 비어 있습니다. 위험을 평가해 작업 지시·후속 조치로 넘기세요.</Note>}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const items = dd.wk.find.split("\n").map((x) => x.trim()).filter(Boolean);
                if (!items.length) return toast("발견 사항을 먼저 적으세요");
                toFu(items.map((t) => newFollowup((dd.wk.area ? dd.wk.area + ": " : "") + t, 2, d.date)));
              }}
            >
              발견 사항을 후속 조치로 보내기
            </Button>
          </div>
        </Card>
        <Card title={<>④ 장비 점검 {badge("eq")}</>} desc="각 항목을 위험 지침 카드(9장) 등급으로 매깁니다. 1 진행 · 2 주의(상사와 상의) · 3 가동 중단. 항목은 ‘설정’에서 바꿉니다.">
          <div className="space-y-3">
            {dd.eq.map((e, i) => {
              const r = e.r.slice(0, L.length),
                n3 = r.filter((v) => v === 3).length,
                n2 = r.filter((v) => v === 2).length,
                n0 = L.length - r.filter(Boolean).length;
              return (
                <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                  <Row onDelete={() => setDay({ eq: del(dd.eq, i) })} deleteLabel="점검 삭제">
                    <input className="field font-medium" value={e.n} placeholder="장비·시설 이름(예: 3호 순찰차)" aria-label="장비 이름" onChange={(ev) => setDay({ eq: set(dd.eq, i, { ...e, n: ev.target.value }) })} />
                  </Row>
                  <div className="divide-y divide-line">
                    {L.map((t, j) => (
                      <div key={j} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-[13px]">
                        <span>
                          {j + 1}. {t}
                        </span>
                        <Seg
                          size="sm"
                          value={e.r[j] || 0}
                          unset={0}
                          onChange={(v) => {
                            const nr = [...e.r];
                            while (nr.length <= j) nr.push(0);
                            nr[j] = v;
                            setDay({ eq: set(dd.eq, i, { ...e, r: nr }) });
                          }}
                          options={[1, 2, 3].map((v) => ({ label: v, value: v }))}
                        />
                      </div>
                    ))}
                  </div>
                  {n3 ? (
                    <Note tone="bad" title={`가동 중단 ${n3}개 항목`}>
                      <p>감독자와 함께 위험을 평가해 합의하고, 합의가 안 되면 한 단계 위로 올립니다. 시정 계획이 서기 전에는 가동하지 않습니다.</p>
                      <Button variant="ghost" size="sm" onClick={() => toFu(e.r.map((v, j) => (v === 3 ? newFollowup(`${e.n || "장비"}: ${L[j]}`, 3, d.date) : null)).filter((x): x is Followup11 => !!x))}>
                        3등급 항목을 후속 조치로
                      </Button>
                    </Note>
                  ) : n2 ? (
                    <Note tone="warn">
                      주의 {n2}개 — 상사와 상의 후 진행하세요.{n0 ? ` 미점검 ${n0}개.` : ""}
                    </Note>
                  ) : n0 ? (
                    <Note>미점검 {n0}개</Note>
                  ) : (
                    <Note tone="ok">모든 항목 1등급 — 진행</Note>
                  )}
                </div>
              );
            })}
            <AddButton onClick={() => setDay({ eq: [...dd.eq, { n: "", r: [] }] })}>점검 추가</AddButton>
          </div>
        </Card>
        <Card title="⑤ 회의·교육">
          <Text label="오늘 참석한 안전 회의·교육" value={dd.mt} placeholder="예: 주간 안전 회의 20분" onChange={(v) => setDay({ mt: v })} />
        </Card>
      </>
    );
  } else if (d.tab === 1) {
    const ms = new Set(A.miss.map((m) => m[0] + m[1]));
    main = (
      <>
        {dateBar}
        <Card title="주간 수행 격자" desc="빨간 칸은 이미 지난 근무일 중 하지 않은 활동입니다. 숫자는 건수입니다. 칸을 누르면 그날 기록으로 갑니다.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-center text-[13px]">
              <thead>
                <tr className="text-mut">
                  <th className="px-2 py-2 text-left">활동</th>
                  {A.W.map((day, i) => (
                    <th key={day} className={cx("px-1 py-2", !A.wd[i] && "opacity-50", day === d.date && "text-accent")}>
                      {DN[i]}
                      <br />
                      <span className="tabular-nums">{day.slice(5)}</span>
                    </th>
                  ))}
                  <th className="px-2">계</th>
                </tr>
              </thead>
              <tbody>
                {AK11.map((k, r) => (
                  <tr key={k} className="border-t border-line">
                    <td className="px-2 py-1.5 text-left">{actLabel(d, k)}</td>
                    {A.W.map((day, i) => {
                      const v = A.grid[r][i],
                        miss = ms.has(day + k);
                      return (
                        <td key={day} className="p-0.5">
                          <button
                            type="button"
                            title={`${day} 일일 기록 열기`}
                            onClick={() => update((c) => ({ ...c, date: day, tab: 0 }))}
                            className={cx("h-8 w-full rounded font-semibold", v ? "bg-ok-soft text-ok" : miss ? "bg-bad-soft text-bad" : A.wd[i] && day <= T ? "bg-surface-2 text-mut" : "text-mut", !A.wd[i] && "opacity-50")}
                          >
                            {v ? (k === "oo" || k === "eq" ? v : "✓") : miss ? "✕" : "·"}
                          </button>
                        </td>
                      );
                    })}
                    <td className="tabular-nums">{A.grid[r].reduce((a, b) => a + (b ? (k === "oo" || k === "eq" ? b : 1) : 0), 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="계층별 기준 대비" desc="기준 빈도는 교재의 계층별 활동 구조를 따랐습니다. 우리 기관 직급에 맞게 해석하세요.">
          <p className="mb-2 text-[14px] font-semibold">{LV11[d.lv]} 기준</p>
          <div className="space-y-2">
            {standards11(d).map((s) => (
              <Note key={s.k} tone={s.ok ? "ok" : "warn"} title={`${actLabel(d, s.k)} — 이번 ${PD11[s.p]} ${s.cnt}/${s.need} ${s.ok ? "달성" : "미달"}`}>
                <p>{s.t}</p>
              </Note>
            ))}
          </div>
        </Card>
        <Card title="주간 요약 문서" actions={<CopyButton text={() => weekDoc11(d)} label="주간 요약 복사" />}>
          <Output text={weekDoc11(d)} />
        </Card>
      </>
    );
  } else if (d.tab === 2) {
    main = (
      <Card title="후속 조치" desc="시정이 끝나면 요청한 직원과 함께 현장을 확인하고 서명해야 종결됩니다. 실제 위험만 남고 근거 없는 불만은 줄어듭니다.">
        <div className="space-y-3">
          {d.fu.length ? (
            d.fu.map((f, i) => (
              <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                <Row tag={SRC11[f.src] ?? "기타"} onDelete={() => update((c) => ({ ...c, fu: del(c.fu, i) }))}>
                  <input className="field font-medium" value={f.t} placeholder="조치할 문제" aria-label="문제" onChange={(e) => setFu(i, { t: e.target.value })} />
                </Row>
                <div className="grid gap-2 sm:grid-cols-4">
                  <Text label="요청자" value={f.req} onChange={(req) => setFu(i, { req })} />
                  <Text label="담당" value={f.who} onChange={(who) => setFu(i, { who })} />
                  <Text label="기한" type="date" value={f.due} onChange={(due) => setFu(i, { due })} />
                  <Sel label="상태" value={f.st} onChange={(st) => setFu(i, { st })} options={FS11.map((s, j): [number, string] => [j, s])} />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip on={!!f.sign} onToggle={() => setFu(i, { sign: f.sign ? 0 : 1 })}>
                    요청자 확인·서명 받음
                  </Chip>
                  <Flags items={A.fu[i]?.g ?? []} />
                </div>
              </div>
            ))
          ) : (
            <p className="text-[13px] text-mut">후속 조치가 없습니다.</p>
          )}
          <AddButton onClick={() => update((c) => ({ ...c, fu: [...c.fu, newFollowup("", 4, today())] }))}>후속 조치 추가</AddButton>
        </div>
      </Card>
    );
  } else {
    const hasData = Object.keys(d.days).some((day) => AK11.some((k) => doneCount(d.days[day], k)));
    main = (
      <Card title="이름과 점검 항목">
        <div className="space-y-3">
          <Sel label="버전" value={d.ver} onChange={(ver) => update((c) => ({ ...c, ver }))} options={[[0, "일반 — 근무 전 검토 · 구역 순회"], [1, "경찰 관서 — 상황실 교대 인수인계 · 시설 점검"]]} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Text label="근무 전 활동 이름(비우면 버전 기본값)" value={d.nm.br} placeholder={NM11[d.ver].br} onChange={(v) => update((c) => ({ ...c, nm: { ...c.nm, br: v } }))} />
            <Text label="순회 활동 이름" value={d.nm.wk} placeholder={NM11[d.ver].wk} onChange={(v) => update((c) => ({ ...c, nm: { ...c.nm, wk: v } }))} />
          </div>
          <p className="text-[12px] text-mut">조직 안에서 부르는 이름(툴박스 토크, 2분 브리핑 등)을 하나로 정해 모두 같은 말을 쓰세요.</p>
          <label className="block text-[13px] text-mut">
            장비 점검 항목 — 한 줄에 하나
            <textarea className="field mt-1 min-h-48" value={d.eqL} onChange={(e) => update((c) => ({ ...c, eqL: e.target.value }))} />
          </label>
          {L.length > cfg.eqMax11 ? <Note tone="warn">{L.length}개 — 너무 자세하면 매일 쓰지 않습니다. 가장 중요한 위험 {cfg.eqMax11}개 안쪽으로 줄이세요.</Note> : <Note tone="ok">{L.length}개 항목</Note>}
          <p className="text-[12px] text-mut">점검표는 그 장비를 쓰는 직원과 감독자가 함께 만들고 고쳐 가는 문서입니다. 정비 체크리스트가 아니라 가동 전 위험 확인용입니다.</p>
          {!hasData && (
            <Button variant="ghost" onClick={loadSample}>
              이번 주 예시 기록 불러오기
            </Button>
          )}
        </div>
      </Card>
    );
  }

  const aside = (
    <>
      <AsideTitle>이번 주</AsideTitle>
      {A.miss.length > 0 ? (
        <Note tone="warn" title={`빠진 활동 ${A.miss.length}칸`}>
          {[...new Set(A.miss.map((m) => m[0]))].map((day) => (
            <p key={day}>
              {day.slice(5)} — {A.miss.filter((m) => m[0] === day).map((m) => actLabel(d, m[1])).join("·")}
            </p>
          ))}
        </Note>
      ) : (
        <Note tone="ok">지난 근무일에 빠진 필수 활동이 없습니다.</Note>
      )}
      {A.r3.length > 0 && (
        <Note tone="bad" title={`가동 중단(3등급) ${A.r3.length}개 항목`}>
          {A.r3.map((r, i) => (
            <p key={i}>
              {r[0].slice(5)} {r[1]}: {r[2]}
            </p>
          ))}
        </Note>
      )}
      {A.late > 0 && (
        <Note tone="bad" title={`지연된 후속 조치 ${A.late}건`}>
          {A.fu
            .filter((x) => x.late)
            .map((x) => (
              <p key={x.i}>
                {x.f.t} ({x.f.who || "담당 없음"}, 기한 {x.f.due})
              </p>
            ))}
        </Note>
      )}
      {A.neg > A.pos && <Note tone="warn">이번 주 징계·지적({A.neg})이 긍정적 접촉({A.pos})보다 많습니다.</Note>}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch11.toText(d, cfg)} label="주간 요약 복사" />
        <span className="text-[12px] text-mut">공유 전에 이름 등 내부 정보를 확인하세요.</span>
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <SubTabs tabs={["일일 기록", "주간 집계", "후속 조치", "설정"]} value={d.tab} onChange={(tab) => update((c) => ({ ...c, tab }))} />
      <ToolLayout stats={stats} main={main} aside={aside} />
      <SourceNote>근거: 교재 제11장 ABSS 6가지 기본 요소, 근무 전 검토·주간·월간 회의와 교대 인계, 1:1 면담, 순회 점검 원칙, 장비별 점검표와 그림 11.3 흐름, 후속 조치 팀, 계층별 역할과 빈도(그림 11.4), 선행 지표, 부록 11.2·11.4~11.7의 구조를 따랐고 문구는 새로 썼습니다. 순회 60분 상한은 교재 기준, 그 밖의 판정 문구는 초안입니다.</SourceNote>
    </div>
  );
}
