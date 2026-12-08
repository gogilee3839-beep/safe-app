"use client";
import { useState } from "react";
import { AU16, CH16, COL16, CR16, RL16, VC16, ch16, credibility16, draft16, gate16, move16, newCard16, verified16, warn16, type Card16, type Ch16Data, type Publish16 } from "@/domain/chapters/ch16";
import { today } from "@/domain/chapters/types";
import { useChapter } from "@/hooks/useChapter";
import { transferWorkflow } from "@/lib/workflow";
import { copyText, toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { Button, Card, Chip, ConfirmButton, CopyButton, Note, Output, Pill, SourceNote, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { Flags, Loading, Sel, Stats, Text, opts, toggle } from "./shared";

function Fieldset({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2 rounded-lg border border-line p-3">
      <legend className="px-1 text-[13px] font-semibold text-accent">{legend}</legend>
      {children}
    </fieldset>
  );
}

export function Tool16() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch16Data>(16);
  const meta = useWorkspace((s) => s.meta);
  const [dragging, setDragging] = useState<number | null>(null);
  if (!d) return <Loading />;
  const x = d.cards[d.sel];
  const setCard = (p: Partial<Card16>) => update((c) => ({ ...c, cards: c.cards.map((y, k) => (k === c.sel ? { ...y, ...p } : y)) }));
  const setPub = (p: Partial<Publish16>) => x && setCard({ p: { ...x.p, ...p } });
  const move = (i: number, to: number) => {
    const r = move16(d, i, to, cfg);
    update(() => r.next);
    if (r.error) toast(r.error);
  };
  const n = COL16.map((_, s) => d.cards.filter((y) => y.st === s).length),
    cr = d.cards.filter((y) => y.cr >= 0),
    pb = d.cards.filter((y) => y.done).length;
  const avgCr = cr.length ? cr.reduce((a, y) => a + credibility16(y), 0) / cr.length : null;

  const stats = (
    <Stats
      items={[
        ["수집·검증", `${n[0]} · ${n[1]}`, "처리 대기"],
        ["태깅·초안", `${n[2]} · ${n[3]}`, "발행 준비"],
        ["평균 신뢰도", avgCr == null ? "-" : `${avgCr.toFixed(1)}/5`, `${cr.length}건 평가`],
        ["발행", `${pb}건`, `초안 ${n[3]}건 중`],
      ]}
    />
  );

  const main = (
    <>
      <Card title="보드" desc="카드를 끌어 다른 열에 놓거나 ◀ ▶ 버튼으로 옮깁니다. 앞 단계 조건을 채워야 다음 단계로 넘어갑니다. 카드를 누르면 아래에서 고칩니다.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COL16.map((name, s) => {
            const L = d.cards.map((y, i) => ({ y, i })).filter((o) => o.y.st === s);
            return (
              <div
                key={name}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging != null) move(dragging, s);
                  setDragging(null);
                }}
                className={cx("min-h-32 space-y-2 rounded-lg bg-surface-2 p-2", dragging != null && "ring-2 ring-accent-soft")}
              >
                <div className="flex items-center justify-between px-1 text-[13px]">
                  <b>{name}</b>
                  <span className="tabular-nums text-mut">{L.length}</span>
                </div>
                {L.length ? (
                  L.map(({ y, i }) => {
                    const w = warn16(y),
                      bad = w.some((z) => z[0] === "bad");
                    return (
                      <div
                        key={i}
                        draggable
                        onDragStart={() => setDragging(i)}
                        onDragEnd={() => setDragging(null)}
                        className={cx("space-y-1.5 rounded-lg border bg-surface p-2 text-[13px] shadow-sm", d.sel === i ? "border-accent ring-2 ring-accent-soft" : "border-line", y.done && "opacity-75")}
                      >
                        <button type="button" className="w-full text-left font-semibold hover:text-accent" onClick={() => update((c) => ({ ...c, sel: c.sel === i ? -1 : i }))}>
                          {y.t || "(제목 없음)"}
                        </button>
                        <div className="flex flex-wrap gap-1">
                          {y.cr >= 0 && <Pill tone={credibility16(y) >= 4 ? "ok" : credibility16(y) >= 3 ? "mut" : "warn"}>신뢰 {credibility16(y)}</Pill>}
                          {s >= 1 && <span className="text-[12px] text-mut">확인 {verified16(y)}/5</span>}
                          {y.done && <Pill tone="ok">발행함</Pill>}
                          {w.length > 0 && <Pill tone={bad ? "bad" : "warn"}>주의 {w.length}</Pill>}
                        </div>
                        <div className="flex justify-between">
                          <Button variant="subtle" size="sm" ariaLabel="이전 단계로" disabled={!s} onClick={() => move(i, s - 1)}>
                            ◀
                          </Button>
                          <Button variant="subtle" size="sm" ariaLabel="다음 단계로" disabled={s >= 3} onClick={() => move(i, s + 1)}>
                            ▶
                          </Button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="px-1 py-4 text-center text-[12px] text-mut">비어 있음</p>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => update((c) => ({ ...c, cards: [...c.cards, newCard16()], sel: c.cards.length }))}>자료 수집</Button>
          {!d.cards.length && (
            <Button variant="ghost" onClick={loadSample}>
              예시 불러오기
            </Button>
          )}
        </div>
      </Card>

      {x && (
        <Card title={<>{COL16[x.st]} 단계 카드 <span className="text-[13px] font-normal text-mut">— 등록 {x.dt}</span></>}>
          <div className="space-y-3">
            <Fieldset legend="① 수집">
              <div className="grid gap-2 sm:grid-cols-2">
                <Text label="제목" value={x.t} onChange={(t) => setCard({ t })} />
                <Text label="출처(기관·저자·매체)" value={x.src} onChange={(src) => setCard({ src })} />
              </div>
              <Text label="URL" value={x.url} placeholder="https://" onChange={(url) => setCard({ url })} />
              <Text area label="메모" value={x.memo} onChange={(memo) => setCard({ memo })} />
            </Fieldset>
            <Fieldset legend="② 검증">
              <div className="grid gap-1.5">
                {VC16.map((v, k) => (
                  <Chip key={k} on={!!x.vc[k]} onToggle={() => setCard({ vc: toggle(x.vc, k) })}>
                    {v}
                  </Chip>
                ))}
              </div>
              <Sel label="출처 신뢰도" value={x.cr} onChange={(c) => setCard({ cr: c })} options={opts(CR16.map((r) => `${r[0]} (${r[1]}/5)`))} />
            </Fieldset>
            <Fieldset legend="③ 태깅">
              <Text label="태그(쉼표로 구분)" value={x.tags} placeholder="예: 폭염, 교통 근무, 지침" onChange={(tags) => setCard({ tags })} />
            </Fieldset>
            <Fieldset legend="④ 발행 초안">
              <Text label="발행 제목" value={x.p.ttl} onChange={(ttl) => setPub({ ttl })} />
              <Text area label="요약 — 원문을 옮기지 말고 내 말로, 우리 부서에 무슨 뜻인지" value={x.p.sum} onChange={(sum) => setPub({ sum })} />
              <div>
                <p className="mb-1 text-[13px] font-medium text-mut">대상</p>
                <div className="flex flex-wrap gap-1.5">
                  {AU16.map((a, k) => (
                    <Chip
                      key={a}
                      on={!!x.p.au[k]}
                      onToggle={() => {
                        const au = [...x.p.au];
                        while (au.length <= k) au.push(0);
                        au[k] = au[k] ? 0 : 1;
                        setPub({ au });
                      }}
                    >
                      {a}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Sel label="채널" value={x.p.ch} onChange={(ch) => setPub({ ch })} options={opts(CH16)} />
                <Sel label="큐레이션 방식" value={x.p.rl} onChange={(rl) => setPub({ rl })} options={opts(RL16)} />
                <Text label="게시 전 검토자" value={x.p.rv} onChange={(rv) => setPub({ rv })} />
                <Text label="유효 기간" type="date" value={x.p.exp} onChange={(exp) => setPub({ exp })} />
              </div>
              <Chip on={!!x.p.own} onToggle={() => setPub({ own: x.p.own ? 0 : 1 })}>
                내 말로 요약했고 출처를 표기했다
              </Chip>
              <Output text={draft16(x)} />
            </Fieldset>
            <div className="flex flex-wrap items-center gap-1.5">
              <Flags items={warn16(x)} />
              {x.st < 3 && gate16(x, x.st + 1, cfg) && <Pill>다음 단계 조건: {gate16(x, x.st + 1, cfg)}</Pill>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" disabled={!x.st} onClick={() => move(d.sel, x.st - 1)}>
                ◀ 이전 단계
              </Button>
              <Button disabled={x.st >= 3} onClick={() => move(d.sel, x.st + 1)}>
                다음 단계 ▶
              </Button>
              {x.st === 3 && (
                <>
                  <Button onClick={() => copyText(draft16(x))}>발행 초안 복사</Button>
                  <Button variant="ghost" onClick={() => setCard({ done: x.done ? "" : today() })}>
                    {x.done ? "발행 취소" : "발행함 표시"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      void transferWorkflow({
                        kind: "ch16_to_ch15",
                        title: x.p.ttl.trim() || x.t,
                        src: x.src,
                        url: x.url,
                        tags: x.tags,
                        sum: x.p.sum || x.memo,
                        dep: meta?.dept || meta?.fn,
                        own: x.p.rv,
                      })
                    }
                  >
                    → 15장(지식 저장소) 이관
                  </Button>
                </>
              )}
              <ConfirmButton confirmLabel="한 번 더 누르면 삭제" onConfirm={() => update((c) => ({ ...c, cards: c.cards.filter((_, k) => k !== c.sel), sel: -1 }))}>
                카드 삭제
              </ConfirmButton>
              <Button variant="subtle" onClick={() => update((c) => ({ ...c, sel: -1 }))}>
                닫기
              </Button>
            </div>
          </div>
        </Card>
      )}
    </>
  );

  const flagged = d.cards.map((y, i) => ({ y, i, w: warn16(y) })).filter((o) => o.w.length);
  const aside = (
    <>
      <AsideTitle>주의가 필요한 카드</AsideTitle>
      {flagged.length ? (
        flagged.slice(0, 6).map((o) => (
          <Note key={o.i} tone={o.w.some((z) => z[0] === "bad") ? "bad" : "warn"} title={`${COL16[o.y.st]} · ${o.y.t || "(제목 없음)"}`}>
            <Flags items={o.w} />
          </Note>
        ))
      ) : (
        <Note tone={d.cards.length ? "ok" : undefined}>{d.cards.length ? "주의가 필요한 카드가 없습니다." : "자료를 수집하면 출처·검증 상태를 점검합니다."}</Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch16.toText(d, cfg)} label="보드 현황·발행 초안 복사" />
        <span className="text-[12px] text-mut">외부 게시 전 기관 정책을 확인하세요.</span>
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <ToolLayout stats={stats} main={main} aside={aside} />
      <SourceNote>근거: 교재 제16장의 큐레이션 4가지 역할(공유·직접 추천·선별 추천·논평), 출처 확인과 반대 관점 교차 검증, 위키 인용 금지, 표절 방지, 콘텐츠 제작 전 질문(용도·검토자·유효 기간), 입력–처리–출력 모델과 칸반 보드 방식의 구조를 따랐고 문구는 새로 썼습니다. 신뢰도 점수와 단계 통과 조건(사실 확인 {cfg.ver16}개)은 초안입니다.</SourceNote>
    </div>
  );
}
