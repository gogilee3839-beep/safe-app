"use client";
import { AG9, G3, G4, IN9, MX9, SQ9, TB9, TBH9, ch09, csv9, cutsValid9, evaluate9, labels9, levels9, maxScore9, record9, resetCard9, type Ch9Data } from "@/domain/chapters/ch09";
import { FIELD_PRESETS } from "@/content/field-presets";
import { resolveAssignedFuncIds } from "@/content/functions";
import type { Tone } from "@/domain/chapters/types";
import { useChapter } from "@/hooks/useChapter";
import { transferWorkflow } from "@/lib/workflow";
import { useWorkspace } from "@/stores/workspace";
import { toast, copyText } from "@/stores/toast";
import { Button, Card, Chip, CopyButton, Field, Note, Pill, Seg, SourceNote, Stat, StatGrid, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { BeginnerHelp } from "../BeginnerHelp";

const set = <T,>(a: T[], i: number, v: T) => a.map((x, k) => (k === i ? v : x));
const toneBox: Record<Tone, string> = { ok: "border-ok bg-ok-soft", warn: "border-warn bg-warn-soft", bad: "border-bad bg-bad-soft", mut: "border-line bg-surface-2" };

export function Tool09() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch9Data>(9);
  const meta = useWorkspace((s) => s.meta);
  if (!d) return <div className="h-96 animate-pulse rounded-xl bg-line/40" />;
  const assignedSet = new Set(resolveAssignedFuncIds(meta));
  const R = evaluate9(d);
  const H = d.hist;
  const n = levels9(d);
  const topN = H.filter((h) => h.top).length,
    disN = H.filter((h) => h.ag === "합의 안 됨").length;

  const axis = (K: "P" | "S" | "F", k: "p" | "s" | "f", title: string) => {
    const L = labels9(d, K);
    const hints = d.mode ? null : TBH9[K];
    return (
      <div className="space-y-1.5">
        <p className="text-[13px] font-semibold text-mut">{title}</p>
        <Seg
          ariaLabel={title}
          value={d[k]}
          unset={-1}
          onChange={(v) => update((c) => ({ ...c, [k]: v }))}
          options={L.map((l, i) => ({ value: i, title: hints?.[i], label: <span className="flex items-center gap-1.5"><b className="tabular-nums opacity-70">{i + 1}</b>{l}</span> }))}
        />
        {hints && d[k] >= 0 && <p className="text-[12px] text-mut">{hints[d[k]]}</p>}
      </div>
    );
  };

  const stats = (
    <StatGrid>
      <Stat label="현재 카드" value={R ? (d.mode ? R.G[1] : "코드 " + R.score) : "-"} sub={d.task.trim() ? d.task.slice(0, 22) : "작업 미입력"} tone={R?.G[2]} />
      <Stat label="저장한 평가" value={`${H.length}건`} sub={H.length ? "마지막 " + H[H.length - 1].d : "없음"} />
      <Stat label="최고 등급" value={`${topN}건`} sub="상위 이관 대상" tone={topN ? "bad" : undefined} />
      <Stat label="합의 안 됨" value={`${disN}건`} sub="다음 상급자로" tone={disN ? "bad" : undefined} />
    </StatGrid>
  );

  const cut = d.cu.cut.map(Number);
  const main = (
    <>
      <BeginnerHelp
        note="출동·작업 직전 1분 안에 ‘지금 진행해도 되는지, 팀장·상사와 대책을 합의했는지’ 판단하는 도구입니다. (참고: 10장은 관서 전체 위험 우선순위, 12장은 작업 단계별 안전 절차 만들기)"
        terms={[
          { term: "P · 발생 가능성", desc: "이 작업 중 위험한 일이 실제로 일어날 가능성이 얼마나 높은지 (낮음·보통·높음)." },
          { term: "S · 심각도", desc: "사고가 났을 때 다치거나 피해가 얼마나 큰지 (경미·보통·심각)." },
          { term: "F · 작업 빈도", desc: "이 작업을 얼마나 자주 하는지. 자주 하는 일일수록 위험 가능성이 올라갑니다." },
          { term: "합의한 통제 방법", desc: "2인 1조, 방검복 착용, 상황실 사전 확인처럼 현장 팀과 상사가 지키기로 약속한 구체적 수단." },
        ]}
      />
      <Card
        title="① 위험 지침 카드"
        desc="작업 전에 발생 가능성·심각도·빈도를 눌러 위험 등급과 권고 조치를 바로 봅니다. 사고가 없었다고 위험이 없는 것은 아닙니다."
        actions={
          <Button variant="ghost" size="sm" onClick={loadSample}>
            예시 불러오기
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-surface-2 p-3">
            <p className="mb-2 text-[12px] font-semibold text-mut">기능별 경찰 현장 프리셋 (누르면 카드에 채워집니다)</p>
            <div className="flex flex-wrap gap-1.5">
              {FIELD_PRESETS.map((pr) => (
                <button
                  key={pr.funcId}
                  type="button"
                  title={pr.desc}
                  onClick={() => {
                    update((c) => ({ ...c, mode: 0, ...pr.ch09 }));
                    toast(`${pr.label} 현장 시나리오를 불러왔습니다`);
                  }}
                  className={cx(
                    "rounded-md border px-2.5 py-1 text-[12px] font-medium transition",
                    assignedSet.has(pr.funcId)
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-line bg-surface text-ink hover:border-accent",
                  )}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>
          <Field label="작업(직무) 이름">{(id) => <input id={id} className="field" value={d.task} placeholder="예: 심야 주취자 신고 현장 출동" onChange={(e) => update((c) => ({ ...c, task: e.target.value }))} />}</Field>
          {axis("P", "p", "발생 가능성")}
          {axis("S", "s", "심각도")}
          {axis("F", "f", "작업 빈도")}
          <div className="flex flex-wrap gap-2">
            <Chip on={!!d.unsure} onToggle={() => update((c) => ({ ...c, unsure: c.unsure ? 0 : 1 }))}>
              아직 모르는 것·의심이 남아 있다
            </Chip>
          </div>
          <div className="space-y-1.5">
            <p className="text-[13px] font-semibold text-mut">상사와의 합의</p>
            <Seg value={d.agree} unset={-1} onChange={(v) => update((c) => ({ ...c, agree: v }))} options={AG9.map((l, v) => ({ label: l, value: v }))} />
          </div>
          <Field label="합의한 통제 방법">{(id) => <input id={id} className="field" value={d.ctrl} placeholder="예: 2인 1조, 방검복 착용 후 접근" onChange={(e) => update((c) => ({ ...c, ctrl: e.target.value }))} />}</Field>
          <details className="rounded-lg border border-line px-3 py-2">
            <summary className="cursor-pointer text-[14px] font-semibold">
              카드 뒷면 — 작업 전 스스로 묻기 <span className="text-mut">({d.sq.filter(Boolean).length}/5)</span>
            </summary>
            <div className="mt-2 grid gap-2">
              {SQ9.map((x, i) => (
                <Chip key={i} on={!!d.sq[i]} onToggle={() => update((c) => ({ ...c, sq: set(c.sq, i, c.sq[i] ? 0 : 1) }))}>
                  {i + 1}. {x}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-mut">멈추고 → 살피고 → 묻고 → 사실로 확인될 때만 진행합니다. 의심이 남으면 멈추고 장비와 현장을 안전하게 한 뒤 상사에게 알립니다.</p>
          </details>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-[12px]">
            <span className="font-medium text-mut">후속 장으로 이관</span>
            <Button
              variant="ghost"
              size="sm"
              disabled={!d.task.trim()}
              onClick={() =>
                void transferWorkflow({
                  kind: "ch09_to_ch10",
                  taskName: d.task,
                  owner: meta?.dept || meta?.fn,
                  p: d.p || 3,
                  s: d.s || 3,
                  ctrl: d.ctrl,
                })
              }
            >
              → 10장(위험 등록부)
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!d.task.trim()}
              onClick={() =>
                void transferWorkflow({
                  kind: "ch09_to_ch12",
                  taskName: d.task,
                  owner: meta?.dept || meta?.fn,
                  ctrl: d.ctrl,
                })
              }
            >
              → 12장(작업안전분석)
            </Button>
          </div>
        </div>
      </Card>

      <Card title="② 등급 기준과 권고 조치">
        <div className="space-y-4">
          <Field label="기준 선택">
            {(id) => (
              <select id={id} className="field max-w-md" value={d.mode} onChange={(e) => update((c) => ({ ...c, mode: +e.target.value, p: -1, s: -1, f: -1 }))}>
                <option value={0}>교재 기준 — 3×3 매트릭스, 등급 1~3</option>
                <option value={1}>우리 조 척도 — 3~5단계, 점수 4등급</option>
              </select>
            )}
          </Field>
          {d.mode ? (
            <>
              <p className="text-[13px] text-mut">점수 = 발생 가능성 × 심각도 × 빈도 (최대 {maxScore9(d)}점). 단계 수·이름·등급 경계는 워크시트에서 정한 값으로 바꾸세요. 이 방식과 기본 경계값은 교재가 아닌 초안입니다.</p>
              <div className="grid gap-3 md:grid-cols-3">
                {(
                  [
                    ["P", "발생 가능성"],
                    ["S", "심각도"],
                    ["F", "빈도"],
                  ] as const
                ).map(([K, t], ki) => (
                  <div key={K} className="space-y-2 rounded-lg border border-line p-3">
                    <Field label={`${t} 단계 수`}>
                      {(id) => (
                        <select id={id} className="field" value={d.cu[`n${K}`]} onChange={(e) => update((c) => ({ ...c, cu: { ...c.cu, [`n${K}`]: +e.target.value }, [["p", "s", "f"][ki]]: -1 }))}>
                          {[3, 4, 5].map((x) => (
                            <option key={x} value={x}>
                              {x}단계
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                    <Field label="단계 이름(낮은 것부터 한 줄에 하나)">
                      {(id) => <textarea id={id} className="field" rows={n[ki]} value={d.cu[`l${K}`]} onChange={(e) => update((c) => ({ ...c, cu: { ...c.cu, [`l${K}`]: e.target.value } }))} />}
                    </Field>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {["중간", "높음", "매우 높음"].map((g, i) => (
                  <Field key={g} label={`${g} — 이 점수 이상`}>
                    {(id) => <input id={id} type="number" min={1} className="field" value={d.cu.cut[i]} onChange={(e) => update((c) => ({ ...c, cu: { ...c.cu, cut: set(c.cu.cut, i, +e.target.value) } }))} />}
                  </Field>
                ))}
              </div>
              {cutsValid9(d) ? (
                <Note tone="ok">
                  낮음 1–{cut[0] - 1} · 중간 {cut[0]}–{cut[1] - 1} · 높음 {cut[1]}–{cut[2] - 1} · 매우 높음 {cut[2]}–{maxScore9(d)}
                </Note>
              ) : (
                <Note tone="bad">경계값은 1보다 크고, 중간 &lt; 높음 &lt; 매우 높음 ≤ {maxScore9(d)} 순서여야 합니다.</Note>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {G4.map((g, i) => (
                  <Field key={i} label={`${g[1]} 권고 조치`}>
                    {(id) => <input id={id} className={cx("field border-l-4", g[2] === "ok" ? "border-l-ok" : g[2] === "warn" ? "border-l-warn" : "border-l-bad")} value={d.cu.r4[i]} onChange={(e) => update((c) => ({ ...c, cu: { ...c.cu, r4: set(c.cu.r4, i, e.target.value) } }))} />}
                  </Field>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="text-center text-[13px]">
                  <thead>
                    <tr>
                      <th className="px-3 py-2 text-left text-mut">심각도 \ 가능성</th>
                      {TB9.P.map((x) => (
                        <th key={x} className="px-3 py-2 text-mut">
                          {x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {TB9.S.map((s, si) => (
                      <tr key={s}>
                        <th className="px-3 py-2 text-left text-mut">{s}</th>
                        {MX9[si].map((v, pi) => {
                          const pp = d.up1 && d.f === 2 ? Math.min(2, d.p + 1) : d.p;
                          const on = d.s === si && pp === pi;
                          const t = G3[v - 1][2];
                          return (
                            <td key={pi} className="p-1">
                              <span className={cx("grid h-10 w-16 place-items-center rounded-md border-2 font-bold", toneBox[t], on ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : "border-transparent")}>{v}</span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Chip on={!!d.up1} onToggle={() => update((c) => ({ ...c, up1: c.up1 ? 0 : 1 }))}>
                빈도 ‘자주’면 발생 가능성을 한 단계 올려 계산(초안 규칙)
              </Chip>
              <p className="text-[12px] text-mut">교재는 빈도가 높을수록 부상 확률이 커진다고만 밝히고 계산 규칙은 정하지 않았습니다. 위 규칙은 선택 사항입니다.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {G3.map((g, i) => (
                  <Field key={i} label={`등급 ${g[0]} · ${g[1]} 권고 조치`}>
                    {(id) => <input id={id} className={cx("field border-l-4", g[2] === "ok" ? "border-l-ok" : g[2] === "warn" ? "border-l-warn" : "border-l-bad")} value={d.r3[i]} onChange={(e) => update((c) => ({ ...c, r3: set(c.r3, i, e.target.value) }))} />}
                  </Field>
                ))}
              </div>
            </>
          )}
          <p className="text-[12px] text-mut">권고 조치 문구는 관서·부서 기준에 맞게 고쳐 쓰세요. 가장 높은 등급은 더 높은 권한자가 수용 여부를 정해야 합니다.</p>
        </div>
      </Card>

      <Card
        title="③ 평가 이력"
        actions={
          <Button variant="ghost" size="sm" onClick={() => copyText(csv9(d))}>
            CSV 텍스트 복사
          </Button>
        }
      >
        {H.length ? (
          <>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {Object.entries(
                H.reduce<Record<string, { n: number; t: Tone }>>((acc, h) => {
                  acc[h.gl] = { n: (acc[h.gl]?.n ?? 0) + 1, t: h.gc };
                  return acc;
                }, {}),
              ).map(([k, v]) => (
                <Pill key={k} tone={v.t}>
                  {k} {v.n}
                </Pill>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13px]">
                <thead className="text-left text-mut">
                  <tr className="border-b border-line">
                    {["날짜", "작업", "가능성", "심각도", "빈도", "점수", "등급", "합의", "통제", ""].map((h) => (
                      <th key={h} className="px-1.5 py-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {H.map((h, i) => ({ h, i }))
                    .reverse()
                    .map(({ h, i }) => (
                      <tr key={i} className="border-b border-line last:border-0">
                        <td className="px-1.5 py-2 tabular-nums">{h.d}</td>
                        <td className="px-1.5">{h.t}</td>
                        <td className="px-1.5">{h.pl}</td>
                        <td className="px-1.5">{h.sl}</td>
                        <td className="px-1.5">{h.fl}</td>
                        <td className="px-1.5 tabular-nums">{h.sc}</td>
                        <td className="px-1.5">
                          <Pill tone={h.gc}>{h.gl}</Pill>
                        </td>
                        <td className="px-1.5">{h.ag}</td>
                        <td className="px-1.5">{h.ct}</td>
                        <td className="text-right">
                          <Button variant="subtle" size="sm" ariaLabel="이력 삭제" onClick={() => update((c) => ({ ...c, hist: c.hist.filter((_, k) => k !== i) }))}>
                            ✕
                          </Button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-[14px] text-mut">저장한 평가가 없습니다.</p>
        )}
      </Card>

      <Card title="④ 도구 도입 준비" desc="카드를 들여오기 전에 조직 환경을 살핍니다. 경영진이 먼저 써 보고, 작은 핵심 그룹을 거쳐 공식·비공식 네트워크로 퍼뜨립니다.">
        <div className="grid gap-3 md:grid-cols-2">
          {IN9.map((q, i) => (
            <Field key={i} label={`${i + 1}. ${q}`}>
              {(id) => <input id={id} className="field" value={d.intro[i]} onChange={(e) => update((c) => ({ ...c, intro: set(c.intro, i, e.target.value) }))} />}
            </Field>
          ))}
        </div>
        {(() => {
          const ni = d.intro.filter((x) => x.trim()).length;
          return (
            <div className="mt-3">
              <Note tone={ni >= 12 ? "ok" : ni >= 6 ? "warn" : "bad"}>
                16개 중 {ni}개 답함{ni < 16 ? " — 비어 있는 질문부터 부서 내에서 함께 논의하세요" : ""}
              </Note>
            </div>
          );
        })()}
      </Card>
      <SourceNote>근거: 교재 제9장의 위험·유해 요인 정의, 의문을 제기하는 태도(멈춤–질문–신중 진행–중단), 위험 지침 카드(표 9.4~9.7, 그림 9.3~9.4의 3×3 위험 코드와 녹·황·적 조치), 상위 이관 2가지 조건, 도입 전 16개 질문의 구조를 따랐고 문구는 새로 썼습니다. ‘우리 조 척도’ 계산 방식과 경계값은 교재가 아닌 초안입니다.</SourceNote>
    </>
  );

  const aside = (
    <>
      <AsideTitle>판정</AsideTitle>
      <div aria-live="polite" className={cx("rounded-xl border-2 p-4", R ? toneBox[R.G[2]] : "border-dashed border-line bg-surface")}>
        {R ? (
          <>
            <p className="text-[12px] font-semibold text-mut">{d.mode ? `점수 ${R.score} / ${maxScore9(d)}` : "위험 코드"}</p>
            <p className="text-[28px] font-black leading-tight">{d.mode ? R.G[1] : `${R.G[0]} · ${R.G[1]}`}</p>
            <p className="mt-2 text-[14px]">{R.rec}</p>
            {R.bump && <p className="mt-1 text-[12px] text-mut">빈도 ‘자주’로 발생 가능성을 한 단계 올려 계산했습니다.</p>}
          </>
        ) : (
          <p className="text-[14px] text-mut">발생 가능성·심각도·빈도 세 가지를 모두 누르면 등급이 나옵니다.</p>
        )}
      </div>
      {!!d.unsure && (
        <Note tone="bad" title="진행하지 마세요">
          <p>불확실한 점이 사실로 확인되기 전에는 작업하지 않습니다. 장비와 현장을 안전하게 하고 상사에게 알리세요.</p>
        </Note>
      )}
      {R?.top && (
        <Note tone="bad" title="상위 리더에게 이관">
          <p>가장 높은 등급입니다. 이 수준에서 위험을 받아들일 수 없으니 더 높은 권한자와 해결책을 정하세요.</p>
        </Note>
      )}
      {d.agree === 1 && (
        <Note tone="bad" title="합의 안 됨 → 한 단계 위로">
          <p>상사는 직원 동의 없이 작업 진행을 지시할 수 없습니다. 지체 없이 다음 상급자에게 올리세요.</p>
        </Note>
      )}
      {R && R.g >= 1 && d.agree !== 0 && !R.top && d.agree !== 1 && <Note tone="warn">작업 전에 상사와 위험과 통제 방법을 상의하고 합의하세요.</Note>}
      {R && d.agree === 0 && !d.ctrl.trim() && <Note tone="warn">합의한 통제 방법을 한 줄로 적어 두세요.</Note>}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button
          onClick={() => {
            const rec = record9(d);
            if (!rec) return toast("작업 이름과 세 가지 선택을 모두 채우세요");
            update((c) => ({ ...c, hist: [...c.hist, rec] }));
            toast("이력에 저장했습니다");
          }}
        >
          이력에 저장
        </Button>
        <Button variant="ghost" onClick={() => update(resetCard9)}>
          새 평가
        </Button>
        <CopyButton variant="ghost" text={() => ch09.toText(d, cfg)} label="9장 결과 복사" />
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
