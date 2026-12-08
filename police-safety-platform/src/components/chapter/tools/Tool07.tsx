"use client";
import { CON7, IND7, RK7, RKD7, SYS7, addExamples7, analyze7, ch07, deleteItem7, newLevel, systemOk, tsv7, type Ch7Data, type Item7, type Level7 } from "@/domain/chapters/ch07";
import { useChapter } from "@/hooks/useChapter";
import { toast } from "@/stores/toast";
import { Button, Card, Chip, ConfirmButton, CopyButton, Note, Output, Pill, SourceNote, cx } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Loading, Stats, SubTabs, Table, set, toggle } from "./shared";

const KC = ["border-l-accent", "border-l-ok", "border-l-warn"];

export function Tool07() {
  const { data: d, update, cfg } = useChapter<Ch7Data>(7);
  if (!d) return <Loading />;
  const A = analyze7(d),
    cur = A[d.cur],
    L = d.lv[d.cur];
  const tw = A.reduce((a, x) => a + x.w.length, 0),
    nr = A.reduce((a, x) => a + x.w.filter((w) => w[1] === "권한 없는 책임").length, 0),
    ns = d.sys.filter(Boolean).length;
  const setL = (p: Partial<Level7>) => update((c) => ({ ...c, lv: set(c.lv, c.cur, { ...c.lv[c.cur], ...p }) }));
  const setI = (i: number, p: Partial<Item7>) => setL({ items: set(L.items, i, { ...L.items[i], ...p }) });
  const resp = L.items.map((x, i) => (x.k === 0 && x.t.trim() ? i : -1)).filter((i) => i >= 0);

  const stats = (
    <Stats
      items={[
        ["배정 항목", `${A.reduce((a, x) => a + x.n, 0)}개`, `${d.lv.length}개 계층`],
        ["권한 없는 책임", `${nr}건`, nr ? "권한을 내려 주세요" : "없음", nr ? "bad" : undefined],
        ["경고 합계", `${tw}건`, "모든 계층", tw ? "warn" : undefined],
        ["책임 체계", `${ns}/5`, "요소 충족", systemOk(d, cfg) ? "ok" : ns ? "bad" : undefined],
      ]}
    />
  );

  const main = (
    <>
      <Card title="① 계층별 책임 배정">
        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          {RK7.map((r, j) => (
            <div key={r} className={cx("rounded-lg border border-l-4 border-line p-2 text-[13px]", KC[j])}>
              <b>{r}</b>
              <p className="text-[12px] text-mut">{RKD7[j]}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SubTabs tabs={d.lv.map((l) => `${l.n || "계층"} ${l.items.filter((x) => x.t.trim()).length}`)} value={d.cur} onChange={(i) => update((c) => ({ ...c, cur: i }))} />
          <AddButton onClick={() => update((c) => ({ ...c, lv: [...c.lv, newLevel("새 계층")], cur: c.lv.length }))}>계층 추가</AddButton>
        </div>
        <div className="mt-3 flex gap-2">
          <input className="field font-semibold" value={L.n} placeholder="계층 이름" aria-label="계층 이름" onChange={(e) => setL({ n: e.target.value })} />
          <ConfirmButton size="sm" confirmLabel="한 번 더 누르면 삭제" onConfirm={() => update((c) => {
            const lv = c.lv.filter((_, k) => k !== c.cur);
            return { ...c, lv: lv.length ? lv : [newLevel("계층")], cur: 0 };
          })}>
            계층 삭제
          </ConfirmButton>
        </div>
        <div className="mt-3 space-y-2">
          {L.items.length ? (
            L.items.map((x, i) => (
              <div key={i} className={cx("grid gap-2 rounded-lg border border-l-4 border-line p-2 md:grid-cols-[110px_1fr_200px_130px_auto]", KC[x.k])}>
                <select className="field" value={x.k} aria-label="구분" onChange={(e) => setI(i, { k: +e.target.value })}>
                  {RK7.map((r, j) => (
                    <option key={j} value={j}>
                      {r}
                    </option>
                  ))}
                </select>
                <input className="field" value={x.t} placeholder="내용 한 줄" aria-label="내용" onChange={(e) => setI(i, { t: e.target.value })} />
                {x.k ? (
                  <select className="field" value={x.l} aria-label="뒷받침할 책임" onChange={(e) => setI(i, { l: +e.target.value })}>
                    <option value={-1}>뒷받침할 책임 고르기</option>
                    {resp.map((j) => (
                      <option key={j} value={j}>
                        {L.items[j].t.slice(0, 20) || "(빈 책임)"}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span />
                )}
                {x.k === 2 ? (
                  <select className="field" value={x.ind} aria-label="지표 성격" onChange={(e) => setI(i, { ind: +e.target.value })}>
                    {IND7.map((r, j) => (
                      <option key={j} value={j}>
                        {r}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span />
                )}
                <Button variant="subtle" size="sm" ariaLabel="항목 삭제" onClick={() => setL(deleteItem7(L, i))}>
                  ✕
                </Button>
              </div>
            ))
          ) : (
            <p className="text-[13px] text-mut">이 계층에 적은 항목이 없습니다.</p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <AddButton onClick={() => setL({ items: [...L.items, { t: "", k: 0, l: -1, ind: 0 }] })}>항목 추가</AddButton>
          {d.cur < 4 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setL(addExamples7(L, d.cur));
                toast("부록 예시 항목을 넣었습니다. 우리 기관에 맞게 고쳐 쓰세요");
              }}
            >
              부록 예시 항목 넣기
            </Button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip on={!!L.stop} onToggle={() => setL({ stop: L.stop ? 0 : 1 })}>
            위험 작업 중단 권한이 직무 설명서에 있다
          </Chip>
          <Chip on={!!L.res} onToggle={() => setL({ res: L.res ? 0 : 1 })}>
            배정된 자원이 문서로 정해져 있다
          </Chip>
        </div>
      </Card>

      <Card title="② 책임 체계와 결과 설정" desc="책임 체계가 돌아가려면 다섯 요소가 모두 있어야 합니다. 책임은 미리 알리고 권한을 세운 뒤에 물어야 하며, 거꾸로 적용할 수 없습니다.">
        <div className="grid gap-2">
          {SYS7.map((x, i) => (
            <Chip key={i} on={!!d.sys[i]} onToggle={() => update((c) => ({ ...c, sys: toggle(c.sys, i) }))}>
              {i + 1}. {x}
            </Chip>
          ))}
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-2">
          {CON7.map((x, i) => (
            <Chip key={i} on={!!d.con[i]} onToggle={() => update((c) => ({ ...c, con: toggle(c.con, i) }))}>
              {x}
            </Chip>
          ))}
        </div>
      </Card>

      <Card title="③ 집계와 배정표">
        <Table
          minWidth={420}
          head={["계층", "책임", "권한", "책임성", "경고"]}
          rows={A.map((a) => [
            a.l.n || "계층",
            a.cnt[0],
            a.cnt[1],
            a.cnt[2],
            a.w.length ? <Pill tone={a.w.some((x) => x[0] === "bad") ? "bad" : "warn"}>{a.w.length}건</Pill> : <Pill tone="ok">0</Pill>,
          ])}
        />
        <div className="mt-3">
          <Output text={tsv7(d)} />
        </div>
        <p className="mt-2 text-[12px] text-mut">칸이 탭으로 나뉘어 있어 엑셀에 붙여 넣으면 열이 나뉩니다.</p>
      </Card>
      <SourceNote>근거: 교재 제7장 표 7.2(책임·권한·책임성의 차이), 표 7.3(책임 체계 5요소), 그림 7.1, 위임의 3단계와 작업 중단 권한, 손실 전 활동 기반 책임, 성과에 대한 결과 설정, 부록 7.1~7.5(계층별 책임 예시)의 구조를 따랐고 문구는 새로 썼습니다.</SourceNote>
    </>
  );

  const aside = (
    <>
      <AsideTitle>{L.n || "계층"} 점검</AsideTitle>
      {cur.w.length ? (
        cur.w.map((x, i) => (
          <Note key={i} tone={x[0]} title={`${x[1]}${x[2] ? " — " + x[2] : ""}`}>
            <p>{x[3]}</p>
          </Note>
        ))
      ) : cur.n ? (
        <Note tone="ok" title="이 계층에는 경고가 없습니다." />
      ) : (
        <Note>항목을 추가하면 권한 없는 책임과 빈 설명 의무를 짚어 줍니다.</Note>
      )}
      <AsideTitle>책임 체계</AsideTitle>
      <Note tone={systemOk(d, cfg) ? "ok" : "bad"} title={`책임 체계 ${ns}/5 ${systemOk(d, cfg) ? "기본 체계가 있습니다." : "체계가 약합니다."}`}>
        {ns < 5 && (
          <p>
            빠진 요소: {SYS7.map((_, i) => (d.sys[i] ? 0 : i + 1)).filter(Boolean).join(", ")}번
          </p>
        )}
      </Note>
      {(!d.con[0] || !d.con[1]) && (
        <Note tone="warn">
          {!d.con[0] && <p>학습 기간 없이 바로 처벌하면 ‘손실 사고는 숨기는 게 낫다’는 메시지가 퍼집니다.</p>}
          {!d.con[1] && <p>결과가 부정적으로만 인식되면 조직 전체가 안전을 부정적으로 보게 됩니다.</p>}
        </Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch07.toText(d, cfg)} label="배정표 복사" />
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
