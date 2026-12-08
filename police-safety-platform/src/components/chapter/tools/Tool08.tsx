"use client";
import { DF8, FAIL8, FQ8, Q8, QL8, ST8, SUB8, VT8, analyze8, ch08, charterDoc, charterValue, ctText, newAction8, type Ch8Data, type Charter8, type Meeting8 } from "@/domain/chapters/ch08";
import { today } from "@/domain/chapters/types";
import { useChapter } from "@/hooks/useChapter";
import { Button, Card, Chip, CopyButton, Empty, Field, Note, Output, Pill, Seg, SourceNote, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Flags, Loading, Row, Sel, Stats, Table, Text, del, set, toggle } from "./shared";

export function Tool08() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch8Data>(8);
  if (!d) return <Loading />;
  const t = d.ct,
    A = analyze8(d, cfg);
  const setCt = (p: Partial<Charter8>) => update((c) => ({ ...c, ct: { ...c.ct, ...p } }));
  const setM = (mi: number, p: Partial<Meeting8>) => update((c) => ({ ...c, mt: set(c.mt, mi, { ...c.mt[mi], ...p }) }));
  const emptyQ = new Set(QL8.filter((_, i) => !A.qok[i]));
  const qField = (i: number) => {
    const q = Q8[i];
    const missing = !ctText(t, q[0]).trim();
    return (
      <Field key={q[0]} label={`${q[1]}${missing ? " · 빈칸" : ""}`} hint={q[2]}>
        {(id) => <input id={id} className={cx("field", missing && "border-warn/60")} value={ctText(t, q[0])} placeholder={q[3]} onChange={(e) => setCt({ [q[0]]: e.target.value } as Partial<Charter8>)} />}
      </Field>
    );
  };
  const n = A.acts.length;
  const tracker = A.acts.filter((a) => a.x.dec.trim() || a.x.a.trim()).sort((a, b) => b.late - a.late || +(a.x.st === 2) - +(b.x.st === 2) || String(a.x.due).localeCompare(String(b.x.due)));
  const nf = d.fail.filter(Boolean).length;

  const stats = (
    <Stats
      items={[
        ["헌장 질문", `${A.q}/13`, "답한 질문", A.q >= 13 ? "ok" : A.q >= cfg.q8 ? "warn" : "bad"],
        ["회의", `${d.mt.length}회`, A.gap ? "주기 지연" : "기록", A.gap ? "warn" : undefined],
        ["후속 조치", n ? `${Math.round((A.done / n) * 100)}%` : "-", `완료 ${A.done}/${n}`],
        ["지연", `${A.late}건`, A.late ? "기한 지남" : "없음", A.late ? "bad" : undefined],
      ]}
    />
  );

  const main = (
    <>
      <Card title="① 위원회 헌장" desc="헌장은 리더십 팀과 첫 위원이 함께 쓰고, 첫 회의에서 고쳐 확정합니다. 권한 범위가 모호하면 위원회가 맡지 않은 일까지 넓어지는 ‘임무 확장’이 생깁니다.">
        <div className="space-y-4">
          {!d.mt.length && !t.pu.trim() && <Empty action={<Button variant="ghost" onClick={loadSample}>예시 헌장과 회의 불러오기</Button>}>비어 있는 헌장입니다.</Empty>}
          <Text label="위원회 이름" value={t.name} placeholder="예: ○○경찰서 보건안전 협의회" onChange={(v) => setCt({ name: v })} />
          <div className="grid gap-3 md:grid-cols-2">{[0, 1, 2, 3, 4, 5, 6, 7].map(qField)}</div>
          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-mut">회의 주기{t.freq < 0 ? " · 빈칸" : ""}</p>
            <Seg value={t.freq} unset={-1} onChange={(v) => setCt({ freq: v })} options={FQ8.map((label, value) => ({ label, value }))} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">{[8, 9, 10, 11, 12, 13].map(qField)}</div>
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium text-mut">의결 방식</p>
              <Seg size="sm" value={t.vote} unset={-1} onChange={(v) => setCt({ vote: v })} options={VT8.map((label, value) => ({ label, value }))} />
            </div>
            <Text label="의장" value={t.chair} placeholder="회의 진행·업무 배정" onChange={(v) => setCt({ chair: v })} />
            <Text label="서기" value={t.rec} placeholder="회의록·과제 추적" onChange={(v) => setCt({ rec: v })} />
            <Text label="시간 관리자" value={t.tk} placeholder="정시 시작·종료" onChange={(v) => setCt({ tk: v })} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip on={!!t.multi} onToggle={() => setCt({ multi: t.multi ? 0 : 1 })}>
              여러 계층·부서 대표 포함
            </Chip>
            <Chip on={!!t.abs} onToggle={() => setCt({ abs: t.abs ? 0 : 1 })}>
              출석 의무·반복 결석 시 교체
            </Chip>
            <Chip on={!!t.emer} onToggle={() => setCt({ emer: t.emer ? 0 : 1 })}>
              즉시 위험은 먼저 시정하고 나중에 검토
            </Chip>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-mut">상설 소위원회</p>
            <div className="flex flex-wrap gap-2">
              {SUB8.map((x, i) => (
                <Chip key={x} on={!!t.subs[i]} onToggle={() => setCt({ subs: toggle(t.subs, i) })}>
                  {x}
                </Chip>
              ))}
            </div>
          </div>
          <Text area label="임시 위원회 — 한 줄에 하나(이름 · 기한)" value={t.adhoc} placeholder="예: 폭염 대비 교통 근무 휴게 개선 · 7월 말" onChange={(v) => setCt({ adhoc: v })} />
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[13px] font-semibold">헌장 초안</p>
              <CopyButton variant="ghost" text={() => charterDoc(t)} label="헌장 초안 복사" />
            </div>
            <Output text={charterDoc(t)} />
          </div>
        </div>
      </Card>

      <Card title="② 회의 기록과 후속 조치">
        <div className="space-y-3">
          {d.mt.length ? (
            d.mt.map((m, mi) => (
              <div key={mi} className="space-y-2 rounded-lg border border-line p-3">
                <div className="grid items-end gap-2 sm:grid-cols-[1fr_90px_90px_auto_auto]">
                  <Text label="회의 날짜" type="date" value={m.d} onChange={(v) => setM(mi, { d: v })} />
                  <Text label="참석" type="number" value={String(m.att)} onChange={(v) => setM(mi, { att: +v })} />
                  <Text label="정원" type="number" value={String(m.tot)} onChange={(v) => setM(mi, { tot: +v })} />
                  <Chip on={!!m.pub} onToggle={() => setM(mi, { pub: m.pub ? 0 : 1 })}>
                    회의록 공유함
                  </Chip>
                  <Button variant="danger" size="sm" onClick={() => update((c) => ({ ...c, mt: del(c.mt, mi) }))}>
                    회의 삭제
                  </Button>
                </div>
                <Flags items={A.mf[mi] ?? []} />
                {m.items.map((x, ii) => {
                  const g = A.acts.find((a) => a.mi === mi && a.ii === ii)?.g ?? [];
                  const s = (p: Partial<typeof x>) => setM(mi, { items: set(m.items, ii, { ...x, ...p }) });
                  return (
                    <div key={ii} className="space-y-1 rounded-md bg-surface-2 p-2">
                      <Row onDelete={() => setM(mi, { items: del(m.items, ii) })} deleteLabel="안건 삭제">
                        <div className="grid gap-1.5 md:grid-cols-[1.2fr_1.2fr_0.8fr_130px_100px]">
                          <input className="field" value={x.a} placeholder="안건" aria-label="안건" onChange={(e) => s({ a: e.target.value })} />
                          <input className="field" value={x.dec} placeholder="결정 사항" aria-label="결정" onChange={(e) => s({ dec: e.target.value })} />
                          <input className="field" value={x.who} placeholder="담당" aria-label="담당" onChange={(e) => s({ who: e.target.value })} />
                          <input className="field" type="date" value={x.due} aria-label="기한" onChange={(e) => s({ due: e.target.value })} />
                          <select className="field" value={x.st} aria-label="상태" onChange={(e) => s({ st: +e.target.value })}>
                            {ST8.map((v, j) => (
                              <option key={j} value={j}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      </Row>
                      <Flags items={g} />
                    </div>
                  );
                })}
                <AddButton onClick={() => setM(mi, { items: [...m.items, newAction8()] })}>안건 추가</AddButton>
              </div>
            ))
          ) : (
            <p className="text-[13px] text-mut">아직 기록한 회의가 없습니다.</p>
          )}
          <AddButton onClick={() => update((c) => ({ ...c, mt: [...c.mt, { d: today(), att: 0, tot: 0, pub: 0, items: [newAction8()] }] }))}>회의 추가</AddButton>
          <h4 className="pt-2 text-[14px] font-semibold">후속 조치 추적표</h4>
          {tracker.length ? (
            <Table
              minWidth={640}
              head={["안건 · 결정", "회의", "담당", "기한", "상태", "표시"]}
              rows={tracker.map((a) => [
                <span key="a" className={a.late ? "text-bad" : undefined}>
                  {a.x.a}
                  {a.x.dec ? " → " + a.x.dec : ""}
                </span>,
                a.m.d || "-",
                a.x.who || "-",
                a.x.due || "-",
                ST8[a.x.st],
                <Flags key="f" items={a.g.filter((g) => g[0] !== "ok")} />,
              ])}
            />
          ) : (
            <p className="text-[13px] text-mut">안건을 적으면 여기에 모입니다. 기한이 지난 항목이 맨 위에 옵니다.</p>
          )}
        </div>
      </Card>

      <Card title="③ 흔한 실패 요인" desc="우리 위원회에 해당하면 누르세요. 기록상 근거가 있으면 옆에 표시합니다.">
        <div className="grid gap-2">
          {FAIL8.map((x, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <Chip on={!!d.fail[i]} onToggle={() => update((c) => ({ ...c, fail: toggle(c.fail, i) }))}>
                {i + 1}. {x}
              </Chip>
              {A.ev[i] && <span className="text-[12px] text-warn">기록상: {A.ev[i]}</span>}
            </div>
          ))}
        </div>
      </Card>

      <Card title="④ 기존 위원회 규정과의 차이" desc="기관 안에 잘 돌아가는 위원회(예: 품질·정보보안 위원회)가 있으면 그 운영 규정을 본떠 고쳐 쓰는 편이 빠릅니다.">
        <div className="space-y-2">
          {d.diff.map((r, i) => (
            <Row key={i} onDelete={() => update((c) => ({ ...c, diff: del(c.diff, i) }))} deleteLabel="행 삭제">
              <div className="grid gap-1.5 md:grid-cols-[130px_1fr_1fr_1fr]">
                <Sel label="항목" value={r.k} onChange={(k) => update((c) => ({ ...c, diff: set(c.diff, i, { ...r, k }) }))} options={DF8.map((x, j): [number, string] => [j, x[0]])} />
                <div>
                  <p className="mb-1 text-[13px] font-medium text-mut">새 헌장</p>
                  <p className="text-[13px]">{charterValue(t, DF8[r.k][1]) || "(헌장 미작성)"}</p>
                </div>
                <Text label="기존 규정" value={r.o} onChange={(o) => update((c) => ({ ...c, diff: set(c.diff, i, { ...r, o }) }))} />
                <Text label="차이와 조치" value={r.m} onChange={(m) => update((c) => ({ ...c, diff: set(c.diff, i, { ...r, m }) }))} />
              </div>
            </Row>
          ))}
          <div className="flex flex-wrap gap-2">
            <AddButton onClick={() => update((c) => ({ ...c, diff: [...c.diff, { k: 0, o: "", m: "" }] }))}>행 추가</AddButton>
            {!d.diff.length && (
              <Button variant="ghost" size="sm" onClick={() => update((c) => ({ ...c, diff: DF8.map((_, k) => ({ k, o: "", m: "" })) }))}>
                헌장 항목으로 행 채우기
              </Button>
            )}
          </div>
          <Text area label="메모" value={d.memo} placeholder="예: 기존 직장협의회·고충 처리 창구와 역할이 겹치는 부분, 통합 여부" onChange={(v) => update((c) => ({ ...c, memo: v }))} />
        </div>
      </Card>
      <SourceNote>근거: 교재 제8장의 참여 이유와 미참여 원인, 안전 위원회의 9가지 실패 요인, 헌장 수립 13개 질문, 임무 확장, 의장·서기·시간 관리자 역할과 위원장 순환, 상설·임시 소위원회 구조, 부록 8.1~8.2의 구조를 따랐고 문구는 새로 썼습니다. 참석률 {cfg.att8}%·주기 {cfg.gap8}배 기준은 초안 값입니다.</SourceNote>
    </>
  );

  const aside = (
    <>
      <AsideTitle>헌장 점검</AsideTitle>
      <Note tone={A.q >= 13 ? "ok" : A.q >= cfg.q8 ? "warn" : "bad"} title={`헌장 13개 질문 중 ${A.q}개 답함`}>
        {A.q < 13 && <p>빈 질문: {[...emptyQ].join(", ")}</p>}
      </Note>
      {(!t.au.trim() || t.au.trim().length < cfg.au8) && (
        <Note tone="bad" title="임무 확장 위험">
          <p>권한 범위를 구체적으로 적으세요. 무엇을 결정하고 무엇은 권고만 하는지, 어떤 일은 다른 부서 몫인지 경계를 밝히면 상사·다른 팀과의 충돌을 줄입니다.</p>
        </Note>
      )}
      {t.lead.trim() && !/순환|교대|교체|돌아/.test(t.lead) && <Note tone="warn">위원장을 경영진이 계속 맡기보다 위원끼리 돌아가며 맡는 방식을 검토하세요.</Note>}
      {t.vote === 2 && <Note tone="warn">위원장 단독 결정은 빠르지만 다양한 관점과 직원 지지를 얻기 어렵습니다. 즉시 위험 대응에만 한정하는 방안을 검토하세요.</Note>}
      <AsideTitle>성공적인 위원회의 7가지 기능</AsideTitle>
      <Card className="!p-3">
        <ul className="space-y-1 text-[13px]">
          {A.wi.map(([ok, label]) => (
            <li key={label} className={ok ? "text-ok" : "text-mut"}>
              {ok ? "✓" : "–"} {label}
            </li>
          ))}
        </ul>
      </Card>
      {A.gap > 0 && <Note tone="warn">헌장 주기({FQ8[t.freq]})보다 {A.gap}일 넘게 회의가 비었습니다.</Note>}
      {nf > 0 && (
        <Note tone={nf >= cfg.fail8 ? "bad" : "warn"} title={`실패 요인 해당 ${nf}개`}>
          <p>{nf >= cfg.fail8 ? "위원회가 불만 토로 자리로 바뀔 위험이 큽니다." : "해당 항목부터 다음 회의 안건으로 올리세요."}</p>
        </Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch08.toText(d, cfg)} label="헌장·추적표·차이 전체 복사" />
        <span className="text-[12px] text-mut">
          <Pill>대외비</Pill> 공유 전에 내부 정보를 확인하세요.
        </span>
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
