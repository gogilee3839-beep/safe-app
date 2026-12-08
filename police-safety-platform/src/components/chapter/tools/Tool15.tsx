"use client";
import { DMP15, KP15, QD15, TY15, ch15, docWarnings, emptyFilter, handover15, handoverText, isUrl, newDoc, quality15, search15, stale15, tags15, transferOwner, type Ch15Data, type Doc15 } from "@/domain/chapters/ch15";
import { today } from "@/domain/chapters/types";
import type { Cfg } from "@/domain/config";
import { useChapter } from "@/hooks/useChapter";
import { copyText, toast } from "@/stores/toast";
import { Button, Card, Chip, ConfirmButton, CopyButton, Note, Pill, Seg, SourceNote, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { Flags, Loading, Sel, Stats, SubTabs, Table, Text, set, toggle } from "./shared";

function DocCard({ d, i, onView, onEdit, onTag }: { d: Doc15; i: number; onView: (i: number) => void; onEdit: (i: number) => void; onTag: (t: string) => void }) {
  const u = isUrl(d.url) ? d.url.trim() : "";
  return (
    <div className="space-y-1.5 rounded-lg border border-line p-3 text-[13px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <b className="text-[14px]">{d.t}</b>
        <Pill>{TY15[d.ty]}</Pill>
        {d.dep && <span className="text-mut">{d.dep}</span>}
      </div>
      {d.sum && <p>{d.sum}</p>}
      <div className="flex flex-wrap items-center gap-1.5">
        {tags15(d).map((t) => (
          <button key={t} type="button" onClick={() => onTag(t)} className="rounded bg-accent-soft px-1.5 py-0.5 text-[12px] text-accent hover:underline">
            #{t}
          </button>
        ))}
        <span className="text-[12px] text-mut">
          출처 {d.src || "-"} · 등록 {d.dt} · 조회 {d.v}회{d.lv ? ` (최근 ${d.lv})` : ""}
        </span>
      </div>
      <div className="flex gap-2">
        {u ? (
          <a href={u} target="_blank" rel="noopener noreferrer" onClick={() => onView(i)} className="rounded-lg bg-accent px-2.5 py-1 text-[13px] font-semibold text-accent-ink">
            링크 열기
          </a>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => onView(i)}>
            열람 기록
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => onEdit(i)}>
          고치기
        </Button>
      </div>
    </div>
  );
}

function List({ items, empty, ...h }: { items: { d: Doc15; i: number }[]; empty: string; onView: (i: number) => void; onEdit: (i: number) => void; onTag: (t: string) => void }) {
  return items.length ? (
    <div className="space-y-2">
      {items.map((o) => (
        <DocCard key={o.i} d={o.d} i={o.i} {...h} />
      ))}
    </div>
  ) : (
    <p className="text-[13px] text-mut">{empty}</p>
  );
}

const avgQ = (D: Doc15[]) => (D.length ? D.reduce((a, x) => a + quality15(x), 0) / D.length : null);
const summary = (d: Ch15Data, cfg: Cfg) => {
  const D = d.docs.filter((x) => x.t.trim()),
    mo = today().slice(0, 7);
  return { D, month: D.filter((x) => x.dt.startsWith(mo)).length, qa: avgQ(D), stale: D.filter((x) => stale15(x, cfg)).length, noTag: D.filter((x) => !tags15(x).length).length };
};

export function Tool15() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch15Data>(15);
  if (!d) return <Loading />;
  const S = summary(d, cfg);
  const deps = [...new Set(d.docs.map((x) => x.dep.trim()).filter(Boolean))].sort();
  const owns = [...new Set(d.docs.map((x) => x.own.trim()).filter(Boolean))].sort();
  const setDoc = (i: number, p: Partial<Doc15>) => update((c) => ({ ...c, docs: set(c.docs, i, { ...c.docs[i], ...p }) }));
  const handlers = {
    onView: (i: number) => update((c) => ({ ...c, docs: set(c.docs, i, { ...c.docs[i], v: (c.docs[i].v || 0) + 1, lv: today() }) })),
    onEdit: (i: number) => update((c) => ({ ...c, ed: i, tab: 0 })),
    onTag: (t: string) => update((c) => ({ ...c, f: { ...c.f, tag: c.f.tag === t ? "" : t }, tab: 1 })),
  };

  const stats = (
    <Stats
      items={[
        ["등록 자료", `${S.D.length}건`, `이번 달 ${S.month}건`],
        ["평균 품질", S.qa == null ? "-" : `${S.qa.toFixed(1)}/7`, "7개 품질 차원"],
        ["오래된 자료", `${S.stale}건`, `${cfg.stale15}년 초과`, S.stale ? "warn" : undefined],
        ["태그 없음", `${S.noTag}건`, "찾기 어려움", S.noTag ? "warn" : undefined],
      ]}
    />
  );

  let main: React.ReactNode;
  if (d.tab === 0) {
    const x = d.docs[d.ed];
    const recent = d.docs.map((doc, i) => ({ d: doc, i })).filter((o) => o.d.t.trim()).sort((a, b) => b.d.dt.localeCompare(a.d.dt) || b.i - a.i).slice(0, cfg.top15);
    const popular = d.docs.map((doc, i) => ({ d: doc, i })).filter((o) => o.d.t.trim() && o.d.v > 0).sort((a, b) => b.d.v - a.d.v).slice(0, cfg.top15);
    main = (
      <>
        {x ? (
          <Card title={d.ed === d.docs.length - 1 && !x.t ? "새 자료 등록" : "자료 고치기"}>
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                <Text label="제목" value={x.t} onChange={(t) => setDoc(d.ed, { t })} />
                <Seg size="sm" value={x.ty} onChange={(ty) => setDoc(d.ed, { ty })} options={TY15.map((label, value) => ({ label, value }))} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Text label="출처(발행처·작성자·문서번호)" value={x.src} onChange={(src) => setDoc(d.ed, { src })} />
                <Text label="링크 또는 보관 위치" value={x.url} placeholder="https://… 또는 공유폴더 경로" onChange={(url) => setDoc(d.ed, { url })} />
              </div>
              <Text label="태그(쉼표로 구분)" value={x.tags} placeholder="예: 출동, 지구대, 교훈" onChange={(tags) => setDoc(d.ed, { tags })} />
              <Text area label="요약 — 왜 이 자료가 필요한가" value={x.sum} onChange={(sum) => setDoc(d.ed, { sum })} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-[13px] text-mut">
                  담당 부서
                  <input className="field mt-1" value={x.dep} list="deps15" onChange={(e) => setDoc(d.ed, { dep: e.target.value })} />
                  <datalist id="deps15">
                    {deps.map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </label>
                <Text label="관리 담당자(직위)" value={x.own} placeholder="예: 생활안전계 경위" onChange={(own) => setDoc(d.ed, { own })} />
                <Text label="자료 작성일" type="date" value={x.dd} onChange={(dd) => setDoc(d.ed, { dd })} />
                <div>
                  <p className="mb-1 text-[13px] font-medium text-mut">보존</p>
                  <Seg size="sm" value={x.keep} onChange={(keep) => setDoc(d.ed, { keep })} options={KP15.map((label, value) => ({ label, value }))} />
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-mut">품질 확인 — 해당하면 누르세요</p>
                <div className="flex flex-wrap gap-1.5">
                  {QD15.map((q, k) => (
                    <Chip key={k} on={!!x.q[k]} onToggle={() => setDoc(d.ed, { q: toggle(x.q, k) })}>
                      {q}
                    </Chip>
                  ))}
                </div>
              </div>
              <Flags items={docWarnings(x, d.docs, cfg)} />
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => {
                    if (!x.t.trim()) return toast("제목을 적으세요");
                    update((c) => ({ ...c, ed: -1 }));
                    toast("등록했습니다");
                  }}
                >
                  등록 완료
                </Button>
                <ConfirmButton confirmLabel="한 번 더 누르면 삭제" onConfirm={() => update((c) => ({ ...c, docs: c.docs.filter((_, k) => k !== c.ed), ed: -1 }))}>
                  이 자료 삭제
                </ConfirmButton>
              </div>
              <p className="text-[12px] text-mut">개인 이름·연락처 같은 개인정보와 대외비 원문은 넣지 말고, 보관 위치만 적으세요.</p>
            </div>
          </Card>
        ) : (
          <Card>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => update((c) => ({ ...c, docs: [...c.docs, newDoc()], ed: c.docs.length }))}>새 자료 등록</Button>
              {!d.docs.length && (
                <Button variant="ghost" onClick={loadSample}>
                  경찰 예시 불러오기
                </Button>
              )}
            </div>
          </Card>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="최근 등록">
            <List items={recent} empty="등록한 자료가 없습니다." {...handlers} />
          </Card>
          <Card title="자주 조회">
            <List items={popular} empty="조회 기록이 없습니다. 링크를 열거나 ‘열람 기록’을 누르면 쌓입니다." {...handlers} />
          </Card>
        </div>
      </>
    );
  } else if (d.tab === 1) {
    const H = search15(d);
    const cnt: Record<string, number> = {};
    S.D.forEach((x) => tags15(x).forEach((t) => (cnt[t] = (cnt[t] || 0) + 1)));
    const setF = (p: Partial<Ch15Data["f"]>) => update((c) => ({ ...c, f: { ...c.f, ...p } }));
    main = (
      <>
        <Card title="검색">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Text label="낱말" value={d.f.q} placeholder="제목·요약·출처" onChange={(q) => setF({ q })} />
              <label className="block text-[13px] text-mut">
                부서
                <select className="field mt-1" value={d.f.dep} onChange={(e) => setF({ dep: e.target.value })}>
                  <option value="">전체</option>
                  {deps.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <Sel label="종류" value={d.f.ty} onChange={(ty) => setF({ ty })} options={[[-1, "전체"], ...TY15.map((x, k): [number, string] => [k, x])]} />
            </div>
            <div className="grid items-end gap-3 sm:grid-cols-3">
              <Text label="등록일 시작" type="date" value={d.f.from} onChange={(from) => setF({ from })} />
              <Text label="등록일 끝" type="date" value={d.f.to} onChange={(to) => setF({ to })} />
              <Button variant="ghost" onClick={() => update((c) => ({ ...c, f: emptyFilter() }))}>
                조건 지우기
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(cnt).length ? (
                Object.keys(cnt)
                  .sort((a, b) => cnt[b] - cnt[a])
                  .map((t) => (
                    <button key={t} type="button" aria-pressed={d.f.tag === t} onClick={() => setF({ tag: d.f.tag === t ? "" : t })} className={cx("rounded-full border px-2.5 py-1 text-[12px]", d.f.tag === t ? "border-accent bg-accent text-accent-ink" : "border-line hover:border-accent")}>
                      #{t} <small>{cnt[t]}</small>
                    </button>
                  ))
              ) : (
                <span className="text-[12px] text-mut">태그가 없습니다.</span>
              )}
            </div>
          </div>
        </Card>
        <Card title={`결과 ${H.length}건`}>
          <List items={H} empty="조건에 맞는 자료가 없습니다." {...handlers} />
        </Card>
      </>
    );
  } else if (d.tab === 2) {
    const L = handover15(d);
    const setHo = (p: Partial<Ch15Data["ho"]>) => update((c) => ({ ...c, ho: { ...c.ho, ...p } }));
    main = (
      <Card title="인사이동 인계 목록" desc="사람이 바뀌거나 조직이 개편되면 정리된 기록이 없을 때 안전 지식이 순식간에 사라집니다. 떠나는 담당자의 자료를 목록으로 넘기세요.">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-[13px] text-mut">
              이동하는 담당자
              <select className="field mt-1" value={d.ho.who} onChange={(e) => setHo({ who: e.target.value })}>
                <option value="">선택</option>
                {owns.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <Text label="인수자" value={d.ho.to} onChange={(to) => setHo({ to })} />
            <Text label="인계일" type="date" value={d.ho.dt} onChange={(dt) => setHo({ dt })} />
          </div>
          {!d.ho.who ? (
            <p className="text-[13px] text-mut">담당자를 고르세요. 자료의 ‘관리 담당자’ 값으로 묶습니다.</p>
          ) : L.length ? (
            <>
              <Table head={["제목", "종류", "보관 위치", "보존", "확인할 점"]} rows={L.map((o) => [o.d.t, TY15[o.d.ty], o.d.url || o.d.src || "-", KP15[o.d.keep], <Flags key="f" items={docWarnings(o.d, d.docs, cfg)} />])} />
              {!d.ho.to.trim() && <Note tone="warn">인수자를 적으세요.</Note>}
            </>
          ) : (
            <p className="text-[13px] text-mut">이 담당자의 자료가 없습니다.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => copyText(handoverText(d, cfg))}>인계 목록 복사</Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!d.ho.who || !d.ho.to.trim()) return toast("담당자와 인수자를 먼저 정하세요");
                const r = transferOwner(d);
                update(() => r.next);
                toast(`${r.count}건의 담당자를 바꿨습니다`);
              }}
            >
              인수자로 담당자 바꾸기
            </Button>
          </div>
        </div>
      </Card>
    );
  } else {
    const n = DMP15.filter((q) => (d.dmp[q[0]] || "").trim()).length;
    main = (
      <Card title="자료 관리 계획" desc="자료 정리는 급하지 않지만 중요한 일이라 늘 뒤로 밀립니다. 아래를 한 번 정해 두면 모두가 같은 방식으로 저장합니다.">
        <div className="space-y-3">
          {DMP15.map(([k, l, ph]) => (
            <Text key={k} label={l} value={d.dmp[k] || ""} placeholder={ph} onChange={(v) => update((c) => ({ ...c, dmp: { ...c.dmp, [k]: v } }))} />
          ))}
          <Note tone={n === 7 ? "ok" : n >= 4 ? "warn" : "bad"}>
            {n}/7 정함{n < 7 ? " — 빈 항목: " + DMP15.filter((q) => !(d.dmp[q[0]] || "").trim()).map((q) => q[1]).join(", ") : ""}
          </Note>
        </div>
      </Card>
    );
  }

  const warned = S.D.map((x) => ({ x, w: docWarnings(x, d.docs, cfg) })).filter((o) => o.w.length);
  const aside = (
    <>
      <AsideTitle>점검</AsideTitle>
      {warned.length ? (
        warned.slice(0, 6).map((o, k) => (
          <Note key={k} tone={o.w.some((w) => w[0] === "bad") ? "bad" : "warn"} title={o.x.t}>
            <Flags items={o.w} />
          </Note>
        ))
      ) : (
        <Note tone={S.D.length ? "ok" : undefined}>{S.D.length ? "경고가 있는 자료가 없습니다." : "자료를 등록하면 태그·출처·품질을 점검합니다."}</Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch15.toText(d, cfg)} label="자료 목록·관리 계획 복사" />
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <SubTabs tabs={["① 자료 등록", "② 검색·열람", "③ 인계 목록", "④ 관리 계획"]} value={d.tab} onChange={(tab) => update((c) => ({ ...c, tab }))} />
      <ToolLayout stats={stats} main={main} aside={aside} />
      <SourceNote>근거: 교재 제15장의 큐레이션 정의(수집·분류·주석·검증·보존), 데이터 품질 7차원, ‘찾을 수 없다면 존재하지 않는다’는 관찰, 인력 교체 시 기록 유실, 5S와 우선순위 원리, 정보 활용 3영역, 데이터 관리 계획 질문의 구조를 따랐고 문구는 새로 썼습니다. 오래된 자료({cfg.stale15}년)와 품질 경고({cfg.q15}개 미만) 기준은 초안입니다.</SourceNote>
    </div>
  );
}
