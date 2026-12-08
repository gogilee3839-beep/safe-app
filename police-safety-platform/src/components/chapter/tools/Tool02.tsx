"use client";
import { CP, CT, CTA, PC, STEP2, WF, analyze2, ch02, deleteArtifact, type Ch2Data } from "@/domain/chapters/ch02";
import { useChapter } from "@/hooks/useChapter";
import { Accordion, Button, Card, Chip, CopyButton, Empty, Note, Pill, Score5, Seg, SourceNote } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Lamp, Loading, Row, Sel, Stats, del, opts, set, toggle } from "./shared";

function Level({ n, title, sub, children }: { n: number; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 rounded-lg border border-line p-3 md:grid-cols-[200px_1fr]">
      <div className="flex gap-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-bold text-accent-ink">{n}</span>
        <div>
          <b className="text-[14px]">{title}</b>
          <p className="text-[12px] text-mut">{sub}</p>
        </div>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

export function Tool02() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch2Data>(2);
  if (!d) return <Loading />;
  const R = analyze2(d, cfg);

  const stats = (
    <Stats
      items={[
        ["말과 현실의 불일치", R.pairs.length ? `${R.pairs.length}건` : "–", `인공물 ${d.art.length} · 가치 ${d.val.length}`, R.pairs.length ? "warn" : undefined],
        ["경고 신호 뚜렷 / 일부", R.wn ? `${R.r} / ${R.y}` : "–", R.wn ? R.st[1] : "미입력", R.wn ? R.st[0] : undefined],
        ["긍정 문화 12쌍", R.ans === 12 ? `${R.tot}/60` : "–", R.ans === 12 ? R.bd[1] : `${R.ans}/12 응답`, R.ans === 12 ? R.bd[0] : undefined],
        ["문화 유형", d.cur >= 0 ? CT[d.cur][0] : "–", d.want >= 0 ? "목표 " + CT[d.want][0] : "목표 미선택"],
      ]}
    />
  );

  const main = (
    <>
      <Card title="① 문화의 세 수준" desc="현장을 둘러보며 본 것(인공물)과 기관이 공식적으로 내세우는 것(표방된 가치)을 적으세요. 가치마다 어긋나는 인공물을 고르면 그 밑의 기본 가정을 적는 칸이 열립니다.">
        <div className="space-y-3">
          <Accordion title="조직 분위기 파악 6단계" aside={`${d.st.filter(Boolean).length}/6`}>
            <div className="grid gap-2 md:grid-cols-2">
              {STEP2.map((s, i) => (
                <Chip key={i} on={!!d.st[i]} onToggle={() => update((c) => ({ ...c, st: toggle(c.st, i) }))}>
                  {i + 1}. {s}
                </Chip>
              ))}
            </div>
          </Accordion>
          <Level n={1} title="인공물" sub="눈으로 보고 만질 수 있는 것: 정리정돈, 장비 상태, 표지판, 복장, 문서">
            {d.art.map((a, i) => (
              <Row key={i} tag={`인공물 ${i + 1}`} onDelete={() => update((c) => deleteArtifact(c, i))} deleteLabel={`인공물 ${i + 1} 삭제`}>
                <input className="field" value={a.t} placeholder="예: 지구대 장비실 앞 통로에 상자가 쌓여 있다" aria-label={`인공물 ${i + 1}`} onChange={(e) => update((c) => ({ ...c, art: set(c.art, i, { t: e.target.value }) }))} />
              </Row>
            ))}
            <AddButton onClick={() => update((c) => ({ ...c, art: [...c.art, { t: "" }] }))}>인공물 추가</AddButton>
          </Level>
          <Level n={2} title="표방된 가치" sub="기관이 스스로에 대해 말하는 것: 슬로건, 사명 선언문, 정책, 공식 발언">
            {d.val.map((v, i) => (
              <div key={i} className="space-y-2 rounded-lg bg-surface-2 p-2">
                <Row tag={`가치 ${i + 1}`} onDelete={() => update((c) => ({ ...c, val: del(c.val, i) }))} deleteLabel={`가치 ${i + 1} 삭제`}>
                  <input className="field" value={v.t} placeholder="예: 사명 선언문 ‘안전이 최우선’" aria-label={`표방된 가치 ${i + 1}`} onChange={(e) => update((c) => ({ ...c, val: set(c.val, i, { ...v, t: e.target.value }) }))} />
                </Row>
                <Sel
                  label="어긋나는 인공물"
                  value={v.l}
                  onChange={(l) => update((c) => ({ ...c, val: set(c.val, i, { ...v, l }) }))}
                  options={opts(d.art.map((a, j) => `인공물 ${j + 1}${a.t ? " · " + a.t.slice(0, 22) : ""}`), "없음")}
                />
                {v.l >= 0 && d.art[v.l] && (
                  <label className="block text-[13px] text-mut">
                    추론한 기본 가정 — 이 어긋남 밑에 깔린 실제 믿음은?
                    <textarea className="field mt-1" value={v.a} placeholder="예: 점검은 보여 주기용이고 실제로는 일정이 먼저다" onChange={(e) => update((c) => ({ ...c, val: set(c.val, i, { ...v, a: e.target.value }) }))} />
                  </label>
                )}
              </div>
            ))}
            <AddButton onClick={() => update((c) => ({ ...c, val: [...c.val, { t: "", l: -1, a: "" }] }))}>표방된 가치 추가</AddButton>
          </Level>
          <Level n={3} title="기본 가정" sub="말하지 않지만 실제로 행동을 움직이는 믿음">
            {R.pairs.length ? (
              R.pairs.map((x) => (
                <div key={x.i} className="space-y-1 rounded-lg border border-line p-2 text-[13px]">
                  <p>
                    <Pill>말</Pill> {x.v.t || "(가치 미입력)"}
                  </p>
                  <p>
                    <Pill tone="warn">현실</Pill> {d.art[x.v.l].t || "(인공물 미입력)"}
                  </p>
                  <p>
                    <Pill tone="bad">믿음</Pill> {x.v.a || <span className="text-mut">위 칸에 추론한 기본 가정을 적으세요</span>}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-mut">2수준의 가치에 어긋나는 인공물을 짝지으면 여기에 정리됩니다.</p>
            )}
          </Level>
          {!d.art.length && !d.val.length && <Empty action={<Button variant="ghost" onClick={loadSample}>예시 관찰 불러오기</Button>}>어떻게 쓰는지 보려면 예시를 불러오세요.</Empty>}
        </div>
      </Card>

      <Card title="② 통제를 무너뜨리는 9가지 경고 신호" desc="사고가 나기 전에 쌓이는 조직의 약한 고리입니다. 우리 기관에서 보이는 정도를 고르고 근거를 짧게 남기세요.">
        <div className="space-y-2">
          {WF.map((w, i) => (
            <div key={i} className="grid gap-2 rounded-lg border border-line p-3 lg:grid-cols-[1fr_auto]">
              <div className="flex gap-2.5">
                <span className="mt-1.5">
                  <Lamp level={Math.max(0, d.wf[i].l)} />
                </span>
                <div>
                  <b className="text-[14px]">
                    {i + 1}. {w[0]}
                  </b>
                  <p className="text-[13px] text-mut">{w[1]}</p>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Seg size="sm" value={d.wf[i].l} unset={-1} onChange={(l) => update((c) => ({ ...c, wf: set(c.wf, i, { ...c.wf[i], l }) }))} options={["없음", "일부", "뚜렷"].map((label, value) => ({ label, value }))} />
                <input className="field" value={d.wf[i].m} placeholder="근거 메모(언제, 어디서 보았나)" aria-label={`${w[0]} 근거 메모`} onChange={(e) => update((c) => ({ ...c, wf: set(c.wf, i, { ...c.wf[i], m: e.target.value }) }))} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px]">
          {R.wn ? (
            <>
              ● 뚜렷 {R.r}개 · ◐ 일부 {R.y}개 · {R.wn}/9 응답 → <Pill tone={R.st[0]}>{R.st[1]}</Pill>
            </>
          ) : (
            <span className="text-mut">신호를 고르면 판정이 나옵니다.</span>
          )}
        </p>
      </Card>

      <Card title="③ 긍정 문화와 부정 문화 12쌍" desc="1 = 왼쪽(부정 문화)에 가깝다 … 5 = 오른쪽(긍정 문화)에 가깝다. 합계는 12~60점입니다.">
        <div className="divide-y divide-line">
          {PC.map((p, i) => (
            <div key={i} className="grid items-center gap-2 py-2 text-[13px] md:grid-cols-[1fr_auto_1fr]">
              <span className="text-bad">
                {i + 1}. {p[1]}
              </span>
              <Score5 value={d.pc[i]} ariaLabel={`${i + 1}번 문화 점수`} onChange={(v) => update((c) => ({ ...c, pc: set(c.pc, i, v) }))} />
              <span className="text-ok md:text-right">{p[0]}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px]">
          {R.ans === 12 ? (
            <>
              합계 <b>{R.tot}</b>/60 → <Pill tone={R.bd[0]}>{R.bd[1]}</Pill>
            </>
          ) : (
            <span className="text-mut">
              {R.ans}/12 응답{R.ans ? ` · 현재 합계 ${R.tot}` : ""}
            </span>
          )}
        </p>
      </Card>

      <Card title="④ 문화 유형과 변화 경로" desc="문화 유형은 엄격한 칸이 아니라 이어진 스펙트럼입니다. 리더십이 바뀌면 유형도 바뀔 수 있습니다.">
        <div className="grid gap-3 md:grid-cols-3">
          <Sel label="지금 우리 기관의 문화 유형" value={d.cur} onChange={(v) => update((c) => ({ ...c, cur: v }))} options={opts(CT.map((x) => x[0]))} />
          <Sel label="바라는 문화 유형" value={d.want} onChange={(v) => update((c) => ({ ...c, want: v }))} options={opts(CT.map((x) => x[0]))} />
          <Sel label="지금 놓인 변화 경로" value={d.path} onChange={(v) => update((c) => ({ ...c, path: v }))} options={opts(CP.map((x) => x[0]))} />
        </div>
      </Card>
      <SourceNote>근거: 교재 제2장 그림 2.1(문화적 변화의 경로), 그림 2.2(문화의 세 수준), 표 2.2(문화 유형), 표 2.3(조직 분위기 파악 6단계), 표 2.4(긍정·부정 문화의 대비), 9가지 경고 신호의 구조를 따랐고 문항은 새로 썼습니다.</SourceNote>
    </>
  );

  const on = d.wf.map((w, i) => ({ w, i })).filter((x) => x.w.l === 2);
  const dWant = d.cur >= 0 && d.want >= 0 ? d.want - d.cur : null;
  const aside = (
    <>
      <AsideTitle>해석</AsideTitle>
      {!R.pairs.length && !R.wn && !R.ans && d.cur < 0 && d.path < 0 && <Note>관찰과 점수를 입력하면 여기에 해석이 나타납니다.</Note>}
      {R.pairs.length > 0 && (
        <Note tone="warn" title={`말과 현실이 어긋나는 곳 ${R.pairs.length}건`}>
          {R.pairs.map((x) => (
            <p key={x.i}>
              <span className="text-ink">
                {x.v.t || "가치"} ↔ {d.art[x.v.l].t || "인공물"}
              </span>
              <br />
              기본 가정: {x.v.a || "미입력"}
            </p>
          ))}
          <p>보이지 않는 기본 가정이 바뀌지 않으면 슬로건만 남은 겉치레 안전에 그칩니다. 추론한 가정은 직원·감독자 면담으로 확인하세요.</p>
        </Note>
      )}
      {R.wn > 0 && (
        <Note tone={R.st[0]} title={`경고 신호: ${R.st[1]}`}>
          {on.map((x) => (
            <p key={x.i}>
              ● <span className="text-ink">{WF[x.i][0]}</span>
              {x.w.m && ` — ${x.w.m}`}
            </p>
          ))}
          <p>
            {R.st[0] === "bad"
              ? "뚜렷한 신호가 여러 개입니다. 생명을 위협하는 상황이 있다면 기다리지 말고 바로 조치하고 의사결정권자에게 알리세요."
              : R.st[0] === "warn"
                ? "아직 뚜렷하지 않아도 신호가 쌓이고 있습니다. 다음 점검 때 같은 항목을 다시 확인하세요."
                : "뚜렷한 경고 신호가 적습니다. 과신으로 이어지지 않도록 외부 비교를 계속하세요."}
          </p>
        </Note>
      )}
      {R.ans === 12 ? (
        <Note tone={R.bd[0]} title={`긍정·부정 문화 ${R.tot}/60 · ${R.bd[1]}`}>
          <p>가장 낮은 항목:</p>
          {R.low.map((x) => (
            <p key={x.i}>
              {x.v}점 · {PC[x.i][1]} → 목표: {PC[x.i][0]}
            </p>
          ))}
        </Note>
      ) : (
        R.ans > 0 && <Note>12쌍 중 {R.ans}쌍에 답했습니다. 모두 답하면 합계 판정이 나옵니다.</Note>
      )}
      {d.cur >= 0 && (
        <Note tone={d.cur <= 1 ? "warn" : "ok"} title={`지금: ${CT[d.cur][0]}`}>
          <p>{CT[d.cur][1]}</p>
          <p>{CTA[d.cur]}</p>
        </Note>
      )}
      {dWant != null && (
        <Note tone={dWant > 1 ? "warn" : "ok"} title={`목표: ${CT[d.want][0]} ${dWant > 0 ? `(${dWant}단계 이동)` : dWant < 0 ? "(현재보다 낮은 단계를 골랐습니다)" : "(현재 유지)"}`}>
          {dWant > 1 && <p>두 단계 이상 떨어져 있습니다. 중간 단계를 거치는 계획이 현실적입니다.</p>}
        </Note>
      )}
      {d.path >= 0 && (
        <Note tone={d.path === 1 ? "ok" : "warn"} title={`변화 경로: ${CP[d.path][0]}`}>
          <p>{CP[d.path][1]}</p>
          <p>{CP[d.path][2]}</p>
        </Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch02.toText(d, cfg)} label="2장 결과 복사" />
        <span className="text-[12px] text-mut">관찰 메모에는 내부 사정이 들어 있으니 공유 전에 확인하세요.</span>
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
