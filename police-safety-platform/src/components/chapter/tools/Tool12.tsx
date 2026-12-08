"use client";
import { CL12, EX12, HI12, PR12, W5, ch12, newJob, newStep, precursorCount, reviewOverdue, stepWarnings, summary12, table12, tsv12, type Ch12Data, type Job12, type Step12 } from "@/domain/chapters/ch12";
import { FIELD_PRESETS } from "@/content/field-presets";
import { resolveAssignedFuncIds } from "@/content/functions";
import { today } from "@/domain/chapters/types";
import { useChapter } from "@/hooks/useChapter";
import { useWorkspace } from "@/stores/workspace";
import { copyText, toast } from "@/stores/toast";
import { Accordion, Button, Card, Chip, CopyButton, Empty, Note, Pill, Seg, SourceNote, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { BeginnerHelp } from "../BeginnerHelp";
import { AddButton, Flags, Loading, Row, Sel, Stats, SubTabs, Table, Text, del, set, toggle } from "./shared";

export function Tool12() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch12Data>(12);
  const meta = useWorkspace((s) => s.meta);
  if (!d) return <Loading />;
  const assignedSet = new Set(resolveAssignedFuncIds(meta));
  const S = summary12(d, cfg),
    R = S.R;
  const setJob = (i: number, p: Partial<Job12>) => update((c) => ({ ...c, jobs: set(c.jobs, i, { ...c.jobs[i], ...p }) }));
  const J = d.jobs[d.sel];
  const setStep = (k: number, p: Partial<Step12>) => J && setJob(d.sel, { steps: set(J.steps, k, { ...J.steps[k], ...p }) });
  const pick = (i: number) =>
    update((c) => {
      const j = c.jobs[i];
      const nj = { ...j, steps: j.steps.length ? j.steps : [newStep()], dt: j.dt || today() };
      return { ...c, sel: i, tab: 1, jobs: set(c.jobs, i, nj) };
    });

  const stats = (
    <Stats
      items={[
        ["직무", `${R.length}개`, R.length ? "1위 " + R[0].j.n.slice(0, 14) : "없음"],
        ["상위 직무 분석", `${S.done}/${S.top.length}`, "통제까지 완료"],
        ["분석 단계", `${S.all}개`, "전체 직무"],
        ["통제 없는 위해", `${S.nc}개`, S.nc ? "채워야 함" : "없음", S.nc ? "bad" : undefined],
      ]}
    />
  );

  let main: React.ReactNode;
  if (d.tab === 0) {
    main = (
      <>
        <BeginnerHelp
          note="위험한 업무 하나를 골라 ‘도착 전 → 진입 → 철수’처럼 작업 순서별로 쪼개고, 단계마다 어떤 위험이 있고 어떤 안전 조치를 할지 적는 도구입니다."
          terms={[
            { term: "JHA (작업위험분석)", desc: "사고 나기 전에 업무를 단계별로 나눠 위험과 예방 수칙을 미리 적어두는 안전 체크리스트 제작법입니다." },
            { term: "공학적 vs 관리적 통제 vs 보호구", desc: "위험 자체를 막는 장치·방호정차(공학적)가 가장 강하고, 다음이 2인 출동·교대 규칙(관리적), 마지막이 방검복·조끼(보호구)입니다." },
            { term: "오류 전조", desc: "시간 압박, 야간 피로, 익숙함으로 대충 넘기기처럼 현장에서 실수를 부르는 사전 징후입니다." },
          ]}
        />
        <Card title="직무 목록과 우선순위 채점" desc={`점수 = 수행 빈도(1~5) + 사고 이력(없음 0·아차사고 2·부상 4·중대 6) + 신규 직무 ${cfg.new12} + 추가 위험 요인 각 1. 가중치는 교재가 아닌 초안입니다.`}>
          <div className="mb-4 rounded-lg border border-line bg-surface-2 p-3">
            <p className="mb-2 text-[12px] font-semibold text-mut">기능별 경찰 현장 JHA 프리셋 (누르면 3단계 분석 포함 직무가 추가됩니다)</p>
            <div className="flex flex-wrap gap-1.5">
              {FIELD_PRESETS.map((pr) => (
                <button
                  key={pr.funcId}
                  type="button"
                  title={pr.desc}
                  onClick={() => {
                    if (d.jobs.some((j) => j.n.trim() === pr.ch12.n.trim())) {
                      toast(`${pr.label} 직무 프리셋이 이미 들어 있습니다`);
                      return;
                    }
                    const cloned = structuredClone(pr.ch12);
                    update((c) => ({ ...c, jobs: [...c.jobs, cloned] }));
                    toast(`${pr.label} JHA 직무를 추가했습니다`);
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
          <div className="space-y-3">
            {d.jobs.length ? (
              d.jobs.map((j, i) => {
                const r = R.findIndex((o) => o.i === i);
                return (
                  <div key={i} className="space-y-2 rounded-lg border border-line p-3">
                    <Row onDelete={() => update((c) => ({ ...c, jobs: del(c.jobs, i), sel: c.sel === i ? -1 : c.sel > i ? c.sel - 1 : c.sel }))} deleteLabel="직무 삭제">
                      <div className="flex items-center gap-2">
                        <input className="field font-medium" value={j.n} placeholder="직무 이름" aria-label="직무 이름" onChange={(e) => setJob(i, { n: e.target.value })} />
                        <Pill tone={r >= 0 && r < cfg.top12 ? "bad" : "mut"}>
                          {S.R.find((o) => o.i === i)?.s ?? 0}점{r >= 0 ? ` · ${r + 1}위` : ""}
                        </Pill>
                      </div>
                    </Row>
                    <div className="flex flex-wrap gap-4 text-[13px] text-mut">
                      <span className="flex items-center gap-2">
                        수행 빈도 <Seg size="sm" value={j.fq} onChange={(fq) => setJob(i, { fq })} options={[1, 2, 3, 4, 5].map((v) => ({ label: v, value: v }))} />
                      </span>
                      <span className="flex items-center gap-2">
                        사고 이력 <Seg size="sm" value={j.hi} onChange={(hi) => setJob(i, { hi })} options={HI12.map((label, value) => ({ label, value }))} />
                      </span>
                      <span className="flex items-center gap-2">
                        신규 여부 <Seg size="sm" value={j.nw} onChange={(nw) => setJob(i, { nw })} options={["기존", "신규"].map((label, value) => ({ label, value }))} />
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {EX12.map((x, k) => (
                        <Chip key={k} on={!!j.ex[k]} onToggle={() => setJob(i, { ex: toggle(j.ex, k) })}>
                          {x}
                        </Chip>
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <Empty action={<Button variant="ghost" onClick={loadSample}>경찰 예시 불러오기</Button>}>직무를 추가하세요.</Empty>
            )}
            <AddButton onClick={() => update((c) => ({ ...c, jobs: [...c.jobs, newJob()] }))}>직무 추가</AddButton>
          </div>
        </Card>
        <Card title="우선순위" desc={`상위 ${cfg.top12}개를 먼저 분석하길 권합니다. ‘분석하기’를 누르면 단계 분석으로 넘어갑니다.`}>
          {R.length ? (
            <Table
              head={["순위", "직무", "점수", "사고 이력", "단계", ""]}
              rows={R.map((o, k) => [
                <b key="r" className={k < cfg.top12 ? "text-bad" : undefined}>
                  {k + 1}
                </b>,
                <span key="n">
                  {o.j.n} {o.j.nw ? <Pill tone="warn">신규</Pill> : null}
                </span>,
                o.s,
                HI12[o.j.hi],
                o.j.steps.filter((s) => s.t.trim()).length,
                <Button key="b" size="sm" variant={d.sel === o.i ? "primary" : "ghost"} onClick={() => pick(o.i)}>
                  {d.sel === o.i ? "분석 중" : "분석하기"}
                </Button>,
              ])}
            />
          ) : (
            <p className="text-[13px] text-mut">직무 이름을 적으면 순위가 나옵니다.</p>
          )}
        </Card>
      </>
    );
  } else if (d.tab === 1) {
    main = !J ? (
      <Card>
        <p className="text-[14px] text-mut">① 직무 우선순위에서 분석할 직무를 고르세요.</p>
        {!d.jobs.length && (
          <div className="mt-2">
            <Button variant="ghost" onClick={loadSample}>
              예시 불러오기
            </Button>
          </div>
        )}
      </Card>
    ) : (
      <>
        <Card title={J.n || "(이름 없는 직무)"}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Text label="작성 팀(작업자 포함)" value={J.team} onChange={(team) => setJob(d.sel, { team })} />
            <Text label="작성일" type="date" value={J.dt} onChange={(dt) => setJob(d.sel, { dt })} />
            <Text label="마지막 검토일" type="date" value={J.rv} onChange={(rv) => setJob(d.sel, { rv })} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Chip on={!!J.wk} onToggle={() => setJob(d.sel, { wk: J.wk ? 0 : 1 })}>
              그 일을 하는 작업자와 함께 작성
            </Chip>
            <Chip on={!!J.ok} onToggle={() => setJob(d.sel, { ok: J.ok ? 0 : 1 })}>
              작업자·상사 검토로 확정
            </Chip>
          </div>
          <p className="mt-2 text-[12px] text-mut">작업자에게 JHA는 업무 성과 평가가 아니라 위험을 살피는 일임을 먼저 알리세요.</p>
        </Card>
        {J.steps.map((s, k) => {
          const nw = W5.filter((q) => s.w[q[0]].trim()).length,
            np = precursorCount(s);
          return (
            <Card key={k}>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="shrink-0 rounded-md bg-accent px-2 py-1 text-[12px] font-bold text-accent-ink">{k + 1}단계</span>
                  <input className="field font-medium" value={s.t} placeholder="단계 — 동사로 시작(예: 순찰차를 세우고 도착 보고한다)" aria-label={`${k + 1}단계 이름`} onChange={(e) => setStep(k, { t: e.target.value })} />
                  <Button
                    variant="subtle"
                    size="sm"
                    ariaLabel="위로"
                    disabled={!k}
                    onClick={() => {
                      const a = [...J.steps];
                      [a[k - 1], a[k]] = [a[k], a[k - 1]];
                      setJob(d.sel, { steps: a });
                    }}
                  >
                    ↑
                  </Button>
                  <Button variant="subtle" size="sm" ariaLabel="단계 삭제" onClick={() => setJob(d.sel, { steps: del(J.steps, k) })}>
                    ✕
                  </Button>
                </div>
                <Accordion title="육하원칙으로 살피기" aside={`${nw}/6`} defaultOpen={!s.t || nw === 6}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {W5.map(([key, l, q]) => (
                      <Text key={key} label={`${l} — ${q}`} value={s.w[key]} onChange={(v) => setStep(k, { w: { ...s.w, [key]: v } })} />
                    ))}
                  </div>
                </Accordion>
                <div className="grid gap-3 md:grid-cols-2">
                  <Text area label="위해(무엇이 어떻게 다치게 하나)" value={s.hz} onChange={(hz) => setStep(k, { hz })} />
                  <div className="space-y-2">
                    <Text area label="통제 수단" value={s.ctl} onChange={(ctl) => setStep(k, { ctl })} />
                    <p className="text-[13px] font-medium text-mut">통제 단계</p>
                    <Seg size="sm" value={s.cl} unset={-1} onChange={(cl) => setStep(k, { cl })} options={CL12.map((label, value) => ({ label, value }))} />
                  </div>
                </div>
                <Accordion title="인적 오류 전조 점검" aside={np ? <Pill tone={np >= cfg.pre12 ? "bad" : "warn"}>{np}개</Pill> : "(0)"}>
                  <div className="space-y-3">
                    {PR12.map(([g, items], gi) => (
                      <div key={g}>
                        <p className="mb-1 text-[13px] font-semibold">{g}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {items.map((x, xi) => (
                            <Chip
                              key={x}
                              on={!!s.pr[gi][xi]}
                              onToggle={() => {
                                const row = [...s.pr[gi]];
                                while (row.length <= xi) row.push(0);
                                row[xi] = row[xi] ? 0 : 1;
                                setStep(k, { pr: set(s.pr, gi, row) });
                              }}
                            >
                              {x}
                            </Chip>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Accordion>
                <Flags items={stepWarnings(s, cfg)} />
              </div>
            </Card>
          );
        })}
        <div className="flex items-center gap-2">
          <AddButton onClick={() => setJob(d.sel, { steps: [...J.steps, newStep()] })}>단계 추가</AddButton>
          <span className="text-[12px] text-mut">단계는 보통 10개 안쪽이 다루기 좋습니다.</span>
        </div>
      </>
    );
  } else {
    const T = J ? table12(J) : [];
    const nc = T.filter((r) => r.hz && !r.ctl).length,
      nh = T.filter((r) => r.pr.length >= cfg.pre12).length;
    main = (
      <Card title="훈련 자료">
        <div className="space-y-3">
          <Sel label="직무" value={d.sel} onChange={(sel) => update((c) => ({ ...c, sel }))} options={[[-1, "선택"], ...d.jobs.map((j, i): [number, string] => [i, j.n || "(이름 없음)"])]} />
          {!J ? (
            <p className="text-[13px] text-mut">직무를 고르세요.</p>
          ) : (
            <>
              <div className="rounded-lg bg-surface-2 p-3 text-[13px]">
                <p className="font-semibold">작업 위험 분석: {J.n}</p>
                <p className="text-mut">
                  작성 팀 {J.team || "-"} · 작성일 {J.dt || "-"} · 검토일 {J.rv || "-"} · {J.ok ? "확정" : "초안"}
                </p>
              </div>
              {T.length ? (
                <Table
                  minWidth={620}
                  head={["단계", "위해", "통제 수단", "주의할 오류 전조"]}
                  rows={T.map((r) => [
                    <span key="t">
                      <b>{r.k}.</b> {r.t}
                    </span>,
                    r.hz || <span className="text-mut">미식별</span>,
                    r.ctl ? (
                      <span>
                        {r.ctl}
                        {r.cl && <small className="block text-mut">{r.cl}</small>}
                      </span>
                    ) : (
                      <span className="text-bad">없음</span>
                    ),
                    r.pr.length ? r.pr.join(", ") : "-",
                  ])}
                />
              ) : (
                <p className="text-[13px] text-mut">단계가 없습니다.</p>
              )}
              {T.length > 0 && (
                <Note tone={nc ? "bad" : nh ? "warn" : "ok"}>
                  {nc ? `통제 수단이 없는 단계 ${nc}개 — 훈련 자료로 쓰기 전에 채우세요. ` : ""}
                  {nh ? `오류 전조가 많은 단계 ${nh}개 — 훈련 때 시연과 그림으로 강조하세요. ` : ""}
                  {!nc && !nh ? "모든 단계에 통제 수단이 있습니다. 작업자·상사 검토를 거쳐 확정하세요." : ""}
                </Note>
              )}
              <Button onClick={() => (J ? copyText(tsv12(J)) : toast("직무를 고르세요"))}>표 텍스트 복사</Button>
            </>
          )}
        </div>
      </Card>
    );
  }

  const aside = (
    <>
      <AsideTitle>점검</AsideTitle>
      {J && !J.wk && <Note tone="warn">그 일을 실제로 하는 작업자를 참여시키세요. 관리자가 모르는 임의 변경과 숨은 위험을 작업자가 압니다.</Note>}
      {J && reviewOverdue(J, cfg) && <Note tone="warn">마지막 검토 후 1년이 넘었습니다. 절차·장비 변화를 반영해 다시 검토하세요.</Note>}
      {S.nc > 0 ? <Note tone="bad">통제 수단이 없는 위해가 {S.nc}개 있습니다.</Note> : R.length > 0 && <Note tone="ok">위해마다 통제 수단이 적혀 있습니다.</Note>}
      {!R.length && <Note>직무를 추가하면 우선순위와 분석 진행 상황이 나옵니다.</Note>}
      {R.length > 0 && (
        <Note title={`상위 ${S.top.length}개 직무`}>
          {S.top.map((o, k) => (
            <p key={o.i}>
              {k + 1}. {o.j.n} — {o.s}점
            </p>
          ))}
        </Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch12.toText(d, cfg)} label="우선순위 포함 전체 복사" />
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <SubTabs tabs={["① 직무 우선순위", "② 단계 분석", "③ 훈련 자료"]} value={d.tab} onChange={(tab) => update((c) => ({ ...c, tab }))} />
      <ToolLayout stats={stats} main={main} aside={aside} />
      <SourceNote>근거: 교재 제12장의 작업 목록 작성과 우선순위 대상 직무 유형(표 12.9), 기본 용어, 육하원칙 질문 체계(표 12.2~12.7), 통제 위계, 인적 성과 원칙과 오류 전조 요인(표 12.10~12.11), 직원 참여와 JHA 이행 과정(그림 12.1~12.2)의 구조를 따랐고 문구는 새로 썼습니다. 채점 가중치와 전조 경고 개수는 초안입니다.</SourceNote>
    </div>
  );
}
