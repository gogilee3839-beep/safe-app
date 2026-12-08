"use client";
import { IQ10, RS10, SP10, ST10, band10, ch10, newRiskItem, ranked10, score10, warnings10, type Ch10Data, type RiskItem } from "@/domain/chapters/ch10";
import { FIELD_PRESETS } from "@/content/field-presets";
import { resolveAssignedFuncIds } from "@/content/functions";
import { useChapter } from "@/hooks/useChapter";
import { transferWorkflow } from "@/lib/workflow";
import { toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { RiskMap } from "@/components/charts/RiskMap";
import { Button, Card, Chip, CopyButton, Empty, Field, Note, Pill, SourceNote, Stat, StatGrid, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { BeginnerHelp } from "../BeginnerHelp";

const set = <T,>(a: T[], i: number, v: T) => a.map((x, k) => (k === i ? v : x));
const opts = (zero: boolean) => [...(zero ? [[0, "-"]] : []), ...[1, 2, 3, 4, 5].map((k) => [k, String(k)])] as [number, string][];

function Sel({ label, value, onChange, options }: { label: string; value: number; onChange: (v: number) => void; options: [number, string][] }) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} className="field" value={value} onChange={(e) => onChange(+e.target.value)}>
          {options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Tool10() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch10Data>(10);
  const meta = useWorkspace((s) => s.meta);
  if (!d) return <div className="h-96 animate-pulse rounded-xl bg-line/40" />;
  const assignedSet = new Set(resolveAssignedFuncIds(meta));
  const R = ranked10(d);
  const nd = d.steps.filter((s) => s.ok).length,
    cur = d.steps.findIndex((s) => !s.ok);
  const nb = R.filter((o) => o.s >= cfg.rHi).length,
    nc = R.filter((o) => o.s >= cfg.rMid && !o.x.ctl.trim()).length;
  const ni = d.iq.filter(Boolean).length;
  const setItem = (j: number, patch: Partial<RiskItem>) => update((c) => ({ ...c, items: set(c.items, j, { ...c.items[j], ...patch }) }));
  const select = (j: number) => {
    update((c) => ({ ...c, sel: c.sel === j ? -1 : j }));
  };
  const goto = (j: number) => {
    const e = document.getElementById(`risk-${j}`);
    e?.scrollIntoView({ behavior: "smooth", block: "center" });
    e?.querySelector("input")?.focus({ preventScroll: true });
  };

  const stats = (
    <StatGrid>
      <Stat label="위험 항목" value={`${R.length}개`} sub={R.length ? `최고 ${R[0].s}점` : "없음"} />
      <Stat label="용납 불가" value={`${nb}개`} sub={`${cfg.rHi}점 이상`} tone={nb ? "bad" : undefined} />
      <Stat label="통제 없음" value={`${nc}개`} sub={`${cfg.rMid}점 이상 중`} tone={nc ? "warn" : undefined} />
      <Stat label="8단계" value={`${nd}/8`} sub={cur >= 0 ? "다음: " + ST10[cur][0] : "완료"} />
    </StatGrid>
  );

  const main = (
    <>
      <BeginnerHelp
        note="관서·부서에서 발견된 여러 위험을 한곳에 모아 ‘확률 × 영향’ 점수로 순위를 매기고, 대책 적용 후 위험이 얼마나 내려갔는지(잔여 위험) 확인하는 도구입니다."
        terms={[
          { term: "줄여야 함 (ALARP)", desc: "당장 중단할 정도는 아니지만 ‘현실적으로 가능한 한 위험을 더 낮춰야 하는 구간’입니다." },
          { term: "잔여 확률 · 잔여 영향", desc: "통제 수단(방검복, 2인 출동 등)을 적용한 뒤에 ‘그래도 남아 있는 위험’ 점수입니다." },
          { term: "영향 범위 (위험 스펙트럼)", desc: "사고 시 피해가 개인에 그치는지, 부서·관서·대국민 신뢰까지 번지는지 나타냅니다." },
        ]}
        rubrics={[
          {
            title: "확률 (1~5) 경찰 현장 예시 기준",
            items: [
              { score: "1점", label: "매우 드묾", desc: "수년에 한 번 있을까 말까 한 상황" },
              { score: "3점", label: "가끔 발생", desc: "분기~연간 몇 차례 실제로 겪는 상황" },
              { score: "5점", label: "거의 항상", desc: "야간·단속 등 매 근무마다 반복 노출" },
            ],
          },
          {
            title: "영향 (1~5) 경찰 현장 예시 기준",
            items: [
              { score: "1점", label: "경미", desc: "단순 찰과상·경미한 물품 손상" },
              { score: "3점", label: "중등도", desc: "치료·병가가 필요한 부상 또는 순찰차 파손" },
              { score: "5점", label: "치명적", desc: "중상·사망·대형 인명·대국민 중대 피해" },
            ],
          },
        ]}
      />
      <Card
        title="① 위험 항목"
        desc="위험 항목을 추가하면 오른쪽 위험 지도에 점이 찍힙니다. 통제 후 잔여 위험도 함께 기록하세요."
        actions={
          <Button variant="ghost" size="sm" onClick={() => update((c) => ({ ...c, items: [...c.items, newRiskItem()] }))}>
            + 위험 항목 추가
          </Button>
        }
      >
        <div className="mb-4 rounded-lg border border-line bg-surface-2 p-3">
          <p className="mb-2 text-[12px] font-semibold text-mut">기능별 경찰 현장 프리셋 (누르면 위험 항목에 추가됩니다)</p>
          <div className="flex flex-wrap gap-1.5">
            {FIELD_PRESETS.map((pr) => (
              <button
                key={pr.funcId}
                type="button"
                title={pr.desc}
                onClick={() => {
                  const existing = new Set(d.items.map((x) => x.n.trim()));
                  const additions = pr.ch10.filter((x) => !existing.has(x.n.trim())).map((x) => ({ ...x }));
                  if (!additions.length) {
                    toast(`${pr.label} 프리셋 항목이 이미 들어 있습니다`);
                    return;
                  }
                  update((c) => ({ ...c, items: [...c.items, ...additions] }));
                  toast(`${pr.label} 위험 항목 ${additions.length}건을 추가했습니다`);
                }}
                className={cx(
                  "rounded-md border px-2.5 py-1 text-[12px] font-medium transition",
                  assignedSet.has(pr.funcId)
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line bg-surface text-ink hover:border-accent",
                )}
              >
                + {pr.label}
              </button>
            ))}
          </div>
        </div>
        {d.items.length ? (
          <div className="space-y-3">
            {d.items.map((x, j) => {
              const s = score10(x.p, x.i),
                b = band10(s, cfg),
                w = warnings10(x, cfg);
              return (
                <div key={j} id={`risk-${j}`} className={cx("space-y-3 rounded-lg border p-3 transition", d.sel === j ? "border-accent ring-2 ring-accent-soft" : "border-line")}>
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-bold text-accent-ink">{j + 1}</span>
                    <input className="field font-medium" value={x.n} placeholder="위험 항목 이름" aria-label={`${j + 1}번 위험 이름`} onChange={(e) => setItem(j, { n: e.target.value })} />
                    <Pill tone={b[0]}>
                      {s} {b[1]}
                    </Pill>
                    <Button variant="subtle" size="sm" ariaLabel={`${j + 1}번 삭제`} onClick={() => update((c) => ({ ...c, items: c.items.filter((_, k) => k !== j), sel: -1 }))}>
                      ✕
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Sel label="확률" value={x.p} onChange={(v) => setItem(j, { p: v })} options={opts(false)} />
                    <Sel label="영향" value={x.i} onChange={(v) => setItem(j, { i: v })} options={opts(false)} />
                    <Field label="담당 부서">{(id) => <input id={id} className="field" value={x.dep} onChange={(e) => setItem(j, { dep: e.target.value })} />}</Field>
                    <Sel label="영향 범위(위험 스펙트럼)" value={x.lv} onChange={(v) => setItem(j, { lv: v })} options={[[-1, "선택"], ...SP10.map((s, k): [number, string] => [k, s])]} />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
                    <Field label="통제 수단">{(id) => <input id={id} className="field" value={x.ctl} onChange={(e) => setItem(j, { ctl: e.target.value })} />}</Field>
                    <Sel label="대응" value={x.rs} onChange={(v) => setItem(j, { rs: v })} options={[[-1, "선택"], ...RS10.map((s, k): [number, string] => [k, s])]} />
                    <Sel label="잔여 확률" value={x.rp} onChange={(v) => setItem(j, { rp: v })} options={opts(true)} />
                    <Sel label="잔여 영향" value={x.ri} onChange={(v) => setItem(j, { ri: v })} options={opts(true)} />
                  </div>
                  <Field label="메모 · 수용 근거">{(id) => <input id={id} className="field" value={x.note} onChange={(e) => setItem(j, { note: e.target.value })} />}</Field>
                  {w.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {w.map((y) => (
                        <Pill key={y[1]} tone={y[0]}>
                          {y[1]}
                        </Pill>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2 text-[12px]">
                    <span className="font-medium text-mut">다음 도구로 이관</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!x.n.trim()}
                      onClick={() =>
                        void transferWorkflow({
                          kind: "ch10_to_ch06",
                          itemName: x.n,
                          owner: x.dep || meta?.dept || meta?.fn,
                          ctl: x.ctl,
                        })
                      }
                    >
                      → 6장(목표·개선과제)
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!x.n.trim()}
                      onClick={() =>
                        void transferWorkflow({
                          kind: "ch10_to_ch12",
                          itemName: x.n,
                          owner: x.dep || meta?.dept || meta?.fn,
                          ctl: x.ctl,
                        })
                      }
                    >
                      → 12장(통제 사전검증)
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty action={<Button variant="ghost" onClick={loadSample}>경찰 예시 불러오기</Button>}>위험 항목을 추가하면 지도에 점이 찍힙니다.</Empty>
        )}
        {R.length > 0 && (
          <div className="mt-5">
            <h4 className="mb-2 text-[14px] font-semibold">우선순위</h4>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-[13px]">
                <thead className="text-left text-mut">
                  <tr className="border-b border-line">
                    {["순위", "위험", "점수", "판정", "잔여", "대응", "담당"].map((h) => (
                      <th key={h} className="px-1.5 py-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {R.map((o, k) => {
                    const b = band10(o.s, cfg),
                      rb = band10(o.r, cfg);
                    return (
                      <tr key={o.j} className="border-b border-line last:border-0">
                        <td className="px-1.5 py-2 tabular-nums">{k + 1}</td>
                        <td className="px-1.5">
                          {o.j + 1}. {o.x.n}
                        </td>
                        <td className="px-1.5 tabular-nums">{o.s}</td>
                        <td className="px-1.5">
                          <Pill tone={b[0]}>{b[1]}</Pill>
                        </td>
                        <td className="px-1.5">
                          {o.r ? (
                            <span className="flex items-center gap-1">
                              <span className="tabular-nums">{o.r}</span> <Pill tone={rb[0]}>{rb[1]}</Pill>
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-1.5">{o.x.rs >= 0 ? RS10[o.x.rs] : "-"}</td>
                        <td className="px-1.5">{o.x.dep || "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      <Card title="② 위험 평가 8단계" desc="1~5단계는 위험 평가, 6~8단계는 위험 관리와 체계 검토입니다. 8단계가 끝나면 1단계로 돌아가 계속 돕니다.">
        <div className="mb-3 flex gap-1" aria-hidden>
          {d.steps.map((s, k) => (
            <span key={k} className={cx("grid h-7 flex-1 place-items-center rounded text-[12px] font-bold", s.ok ? "bg-ok text-white" : k === cur ? "bg-accent text-accent-ink" : "bg-surface-2 text-mut", k === 5 && "ml-2")}>
              {k + 1}
            </span>
          ))}
        </div>
        <p className="mb-3 text-[13px] text-mut">
          {nd}/8단계 완료{cur >= 0 ? ` · 지금 할 단계: ${cur + 1}. ${ST10[cur][0]}` : " · 한 바퀴 완료 — 결과를 반영해 1단계부터 다시 점검하세요"}
        </p>
        <ol className="space-y-2">
          {ST10.map((s, k) => (
            <li key={k} className={cx("grid gap-2 rounded-lg border p-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]", k === cur ? "border-accent" : "border-line")}>
              <div>
                <Chip on={!!d.steps[k].ok} onToggle={() => update((c) => ({ ...c, steps: set(c.steps, k, { ...c.steps[k], ok: c.steps[k].ok ? 0 : 1 }) }))}>
                  <b>
                    {k + 1}. {s[0]}
                  </b>
                  <span className="block text-[12px] text-mut">{s[1]}</span>
                </Chip>
              </div>
              <input className="field self-center" value={d.steps[k].m} placeholder="메모" aria-label={`${k + 1}단계 메모`} onChange={(e) => update((c) => ({ ...c, steps: set(c.steps, k, { ...c.steps[k], m: e.target.value }) }))} />
            </li>
          ))}
        </ol>
      </Card>

      <Card title="③ 위험 관리 부서와의 연계" desc="안전 업무와 위험 관리(보험·재정·감사) 업무가 서로 다른 부서에 있으면 위험의 정의와 접근이 달라 부딪히기 쉽습니다.">
        <div className="grid gap-2 md:grid-cols-2">
          {IQ10.map((x, k) => (
            <Chip key={k} on={!!d.iq[k]} onToggle={() => update((c) => ({ ...c, iq: set(c.iq, k, c.iq[k] ? 0 : 1) }))}>
              {k + 1}. {x}
            </Chip>
          ))}
        </div>
        <div className="mt-3">
          <Note tone={ni >= 6 ? "ok" : ni >= 3 ? "warn" : "bad"}>
            {ni}/8 확인{ni < 8 ? " — 확인하지 못한 질문은 위험 관리 담당 부서와 만나 채우세요" : ""}
          </Note>
        </div>
      </Card>
      <SourceNote>근거: 교재 제10장의 위험 정의, 4가지 대응(회피·통제·이전·수용), 표 10.1·그림 10.2(위험 평가 8단계), 그림 10.1(총위험과 잔여위험), ALARP와 허용 가능한 위험, 위험 관리 부서 연계 8개 질문, 5단계 위험 스펙트럼의 구조를 따랐고 문구는 새로 썼습니다.</SourceNote>
    </>
  );

  const x = d.items[d.sel];
  const aside = (
    <>
      <AsideTitle>위험 지도</AsideTitle>
      <Card className="!p-3">
        <RiskMap items={d.items} sel={d.sel} showResidual={!!d.showR} cfg={cfg} onSelect={select} />
        <div className="mt-2 flex flex-wrap justify-center gap-3 text-[12px] text-mut">
          <span className="flex items-center gap-1">
            <i className="h-3 w-3 rounded-sm bg-ok-soft ring-1 ring-ok" />
            수용 가능 1–{cfg.rMid - 1}
          </span>
          <span className="flex items-center gap-1">
            <i className="h-3 w-3 rounded-sm bg-warn-soft ring-1 ring-warn" />
            줄여야 함 {cfg.rMid}–{cfg.rHi - 1}
          </span>
          <span className="flex items-center gap-1">
            <i className="h-3 w-3 rounded-sm bg-bad-soft ring-1 ring-bad" />
            용납 불가 {cfg.rHi}–25
          </span>
        </div>
        <div className="mt-2 flex justify-center">
          <Chip on={!!d.showR} onToggle={() => update((c) => ({ ...c, showR: c.showR ? 0 : 1 }))}>
            잔여 위험 위치 함께 보기
          </Chip>
        </div>
      </Card>
      {x ? (
        <Note title={`${d.sel + 1}. ${x.n || "(이름 없음)"}`}>
          {(() => {
            const s = score10(x.p, x.i),
              r = score10(x.rp, x.ri),
              b = band10(s, cfg),
              rb = band10(r, cfg);
            return (
              <dl className="grid grid-cols-[48px_1fr] gap-x-2 gap-y-1 text-[13px]">
                <dt>점수</dt>
                <dd className="text-ink">
                  {x.p}×{x.i} = {s} <Pill tone={b[0]}>{b[1]}</Pill>
                </dd>
                <dt>잔여</dt>
                <dd className="text-ink">
                  {r ? (
                    <>
                      {x.rp}×{x.ri} = {r} <Pill tone={rb[0]}>{rb[1]}</Pill>
                    </>
                  ) : (
                    "미평가"
                  )}
                </dd>
                <dt>담당</dt>
                <dd className="text-ink">{x.dep || "-"}</dd>
                <dt>통제</dt>
                <dd className="text-ink">{x.ctl || "-"}</dd>
                <dt>대응</dt>
                <dd className="text-ink">{x.rs >= 0 ? RS10[x.rs] : "-"}</dd>
                <dt>범위</dt>
                <dd className="text-ink">{x.lv >= 0 ? SP10[x.lv] : "-"}</dd>
                {x.note && (
                  <>
                    <dt>메모</dt>
                    <dd className="text-ink">{x.note}</dd>
                  </>
                )}
              </dl>
            );
          })()}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {warnings10(x, cfg).map((y) => (
              <Pill key={y[1]} tone={y[0]}>
                {y[1]}
              </Pill>
            ))}
          </div>
          <div className="pt-1">
            <Button variant="ghost" size="sm" onClick={() => goto(d.sel)}>
              항목으로 이동
            </Button>
          </div>
        </Note>
      ) : (
        <Note>지도의 점을 누르면 상세가 여기에 나옵니다.</Note>
      )}
      <p className="text-[12px] text-mut">경계값({cfg.rMid}점, {cfg.rHi}점)은 교재가 아닌 초안입니다. 교재는 ‘합리적으로 실행 가능한 한 낮게(ALARP)’ 줄이고, 수용은 잠재 손실 전체를 평가한 뒤에만 하라고 합니다.</p>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={() => ch10.toText(d, cfg)} label="위험 등록부·8단계 복사" />
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
