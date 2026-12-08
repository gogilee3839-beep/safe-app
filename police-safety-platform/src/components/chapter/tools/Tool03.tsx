"use client";
import { useState } from "react";
import { FM3, FQ3, NT3, addNode, analyze3, autoLayout, ch03, deleteNode, exportMap3, importMap3, lines3, nodeIndex, nodeName, pipe3, type Ch3Data } from "@/domain/chapters/ch03";
import { useChapter } from "@/hooks/useChapter";
import { copyText, toast } from "@/stores/toast";
import { NetworkMap } from "@/components/charts/NetworkMap";
import { Accordion, Button, Card, CopyButton, Field, Note, SourceNote } from "@/components/ui";
import { AsideTitle, ToolLayout } from "../ToolLayout";
import { AddButton, Loading, Row, Sel, Stats, del, set } from "./shared";

export function Tool03() {
  const { data: d, update, loadSample, cfg } = useChapter<Ch3Data>(3);
  const [pending, setPending] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState(0);
  const [io, setIo] = useState("");
  if (!d) return <Loading />;
  const A = analyze3(d, cfg),
    P = pipe3(d),
    L = lines3(d, cfg);

  const tap = (id: number) => {
    if (pending === null) return setPending(id);
    if (pending === id) return setPending(null);
    const from = pending;
    update((c) => ({ ...c, links: [...c.links, { a: from, b: id, ...c.dl }] }));
    setPending(null);
    toast("연결을 추가했습니다");
  };
  const nodeOpts: [number, string][] = [[-1, "선택"], ...d.nodes.map((n): [number, string] => [n.id, n.n || "노드"])];

  const stats = (
    <Stats
      items={[
        ["노드 / 연결", A.T ? `${A.T} / ${A.L.length}` : "–", A.T > 1 ? `연결 밀도 ${A.dens.toFixed(0)}%` : "노드를 추가하세요"],
        ["병목 연결", A.T ? `${A.slow.length}개` : "–", `${cfg.slow}분 이상`, A.slow.length ? "bad" : undefined],
        ["리더십 3단계 밖", A.dist ? `${A.far.length}개` : "–", A.dist ? "노드" : "리더십 미지정", A.far.length ? "bad" : undefined],
        ["파이프라인 도달률", P.n ? `${(P.r * 100).toFixed(0)}%` : "–", P.n ? `${P.n}개 구간 반영` : "손실 % 미입력", P.n ? (P.r * 100 < cfg.reach ? "bad" : "ok") : undefined],
      ]}
    />
  );

  const main = (
    <>
      <Card title="① 상황 정보 흐름 맵" desc="노드(부서·기관·직위)를 추가하세요. 지도에서 노드를 차례로 두 번 누르면 아래 기본값으로 연결이 생기고, 끌어서 자리를 옮길 수 있습니다.">
        <form
          className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return toast("노드 이름을 입력하세요");
            update((c) => addNode(c, name.trim(), type));
            setName("");
          }}
        >
          <Field label="새 노드 이름">{(id) => <input id={id} className="field" value={name} placeholder="예: 112치안종합상황실" onChange={(e) => setName(e.target.value)} />}</Field>
          <Sel label="유형" value={type} onChange={setType} options={NT3.map((t, j): [number, string] => [j, t])} />
          <Button type="submit">노드 추가</Button>
        </form>
        <div className="mt-3 grid gap-3 rounded-lg bg-surface-2 p-3 sm:grid-cols-4">
          <Sel label="새 연결: 경로" value={d.dl.f} onChange={(v) => update((c) => ({ ...c, dl: { ...c.dl, f: v } }))} options={FM3.map((x, j): [number, string] => [j, x])} />
          <Sel label="방향" value={d.dl.bi} onChange={(v) => update((c) => ({ ...c, dl: { ...c.dl, bi: v } }))} options={[[0, "일방(먼저 → 나중)"], [1, "양방"]]} />
          <Sel label="빈도" value={d.dl.fq} onChange={(v) => update((c) => ({ ...c, dl: { ...c.dl, fq: v } }))} options={FQ3.map((x, j): [number, string] => [j, x])} />
          <Field label="평균 전달 시간(분)">{(id) => <input id={id} type="number" min={0} className="field" value={d.dl.m} onChange={(e) => update((c) => ({ ...c, dl: { ...c.dl, m: +e.target.value } }))} />}</Field>
        </div>
        <p aria-live="polite" className="mt-3 min-h-5 text-[13px] text-warn">
          {pending !== null && nodeIndex(d, pending) >= 0 ? `‘${nodeName(d, pending)}’에서 출발합니다. 받을 노드를 누르세요. 같은 노드를 다시 누르면 취소됩니다.` : A.T > 1 ? <span className="text-mut">노드 두 개를 차례로 누르면 연결이 생깁니다.</span> : ""}
        </p>
        <div className="mt-1 overflow-x-auto rounded-lg border border-line bg-surface-2">
          <div className="min-w-[560px]">
            <NetworkMap d={d} cfg={cfg} pending={pending} onTap={tap} onMove={(id, x, y) => update((c) => ({ ...c, nodes: c.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)) }))} />
          </div>
        </div>
        <p className="mt-2 text-[12px] text-mut">실선 공식 · 점선 비공식 · 빨간 굵은 선 병목({cfg.slow}분 이상) · 파란 굵은 원 리더십 · 초록 점선 원 안전 담당 · 빨간 점선 원 고립 · 원 안 숫자 = 연결 수</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {d.nodes.length ? (
            <Button variant="ghost" size="sm" onClick={() => update(autoLayout)}>
              원형으로 다시 배치
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={loadSample}>
              예시 맵 불러오기
            </Button>
          )}
        </div>
        <div className="mt-3 space-y-2">
          {d.nodes.length > 0 && (
            <Accordion title={`노드 목록 (${d.nodes.length})`} aside="이름·유형 고치기">
              <div className="space-y-2">
                {d.nodes.map((n, i) => (
                  <Row
                    key={n.id}
                    tag={A.deg[n.id]}
                    onDelete={() => {
                      if (pending === n.id) setPending(null);
                      update((c) => deleteNode(c, n.id));
                    }}
                    deleteLabel={`${n.n} 삭제`}
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input className="field" value={n.n} aria-label="노드 이름" onChange={(e) => update((c) => ({ ...c, nodes: set(c.nodes, i, { ...n, n: e.target.value }) }))} />
                      <select className="field" value={n.t} aria-label="노드 유형" onChange={(e) => update((c) => ({ ...c, nodes: set(c.nodes, i, { ...n, t: +e.target.value }) }))}>
                        {NT3.map((t, j) => (
                          <option key={j} value={j}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </Row>
                ))}
              </div>
            </Accordion>
          )}
          {d.links.length > 0 && (
            <Accordion title={`연결 목록 (${d.links.length})`} aside="방향·경로·빈도·분">
              <div className="space-y-2">
                {d.links.map((l, i) => {
                  const s = (patch: Partial<typeof l>) => update((c) => ({ ...c, links: set(c.links, i, { ...l, ...patch }) }));
                  return (
                    <Row key={i} onDelete={() => update((c) => ({ ...c, links: del(c.links, i) }))} deleteLabel="연결 삭제">
                      <div className="grid items-center gap-2 sm:grid-cols-[1fr_90px_90px_90px_80px]">
                        <span className="text-[13px]">
                          {nodeName(d, l.a)} {l.bi ? "⇄" : "→"} {nodeName(d, l.b)}
                        </span>
                        <select className="field" aria-label="방향" value={l.bi} onChange={(e) => s({ bi: +e.target.value })}>
                          <option value={0}>일방</option>
                          <option value={1}>양방</option>
                        </select>
                        <select className="field" aria-label="공식 여부" value={l.f} onChange={(e) => s({ f: +e.target.value })}>
                          {FM3.map((x, j) => (
                            <option key={j} value={j}>
                              {x}
                            </option>
                          ))}
                        </select>
                        <select className="field" aria-label="빈도" value={l.fq} onChange={(e) => s({ fq: +e.target.value })}>
                          {FQ3.map((x, j) => (
                            <option key={j} value={j}>
                              {x}
                            </option>
                          ))}
                        </select>
                        <input className="field" type="number" min={0} aria-label="평균 전달 시간(분)" value={l.m} onChange={(e) => s({ m: +e.target.value })} />
                      </div>
                    </Row>
                  );
                })}
              </div>
            </Accordion>
          )}
        </div>
      </Card>

      <Card title="② 기준 노드" desc="리더십 노드를 정하면 각 노드에서 리더십까지 몇 단계 만에 정보가 닿는지 계산합니다. 영향력은 대체로 세 단계를 넘으면 흐려집니다.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Sel label="리더십(최종 의사결정) 노드" value={d.lead} onChange={(v) => update((c) => ({ ...c, lead: v }))} options={nodeOpts} />
          <Sel label="안전 담당(우리) 노드" value={d.me} onChange={(v) => update((c) => ({ ...c, me: v }))} options={nodeOpts} />
        </div>
      </Card>

      <Card title="③ 의사소통 파이프라인" desc="위험 정보가 현장에서 리더십까지 올라가는 구간마다, 걸러지거나 늦어져 사실상 전달되지 않는 비율(%)을 어림해 적으세요. 남는 비율을 곱해 최종 도달률을 계산합니다.">
        <div className="space-y-2">
          {d.pipe.map((p, i) => (
            <Row key={i} onDelete={() => update((c) => ({ ...c, pipe: del(c.pipe, i) }))} deleteLabel="구간 삭제">
              <div className="grid grid-cols-[1fr_100px] gap-2">
                <input className="field" value={p.n} aria-label="구간 이름" onChange={(e) => update((c) => ({ ...c, pipe: set(c.pipe, i, { ...p, n: e.target.value }) }))} />
                <input className="field" type="number" min={0} max={100} value={p.l} placeholder="손실 %" aria-label="손실 비율" onChange={(e) => update((c) => ({ ...c, pipe: set(c.pipe, i, { ...p, l: e.target.value }) }))} />
              </div>
            </Row>
          ))}
          <AddButton onClick={() => update((c) => ({ ...c, pipe: [...c.pipe, { n: "", l: "" }] }))}>구간 추가</AddButton>
        </div>
      </Card>

      <Card title="④ 맵 내보내기·불러오기" desc="이 장의 맵(노드·연결·기준 노드)만 문자열로 복사해 다른 조와 주고받을 수 있습니다. 불러오면 현재 맵을 바꿉니다.">
        <textarea className="field" value={io} placeholder="여기에 맵 문자열을 붙여 넣으세요" aria-label="맵 문자열" onChange={(e) => setIo(e.target.value)} />
        <div className="mt-2 flex gap-2">
          <Button
            onClick={() => {
              const j = exportMap3(d);
              setIo(j);
              copyText(j);
            }}
          >
            맵 문자열 만들기·복사
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              const n = importMap3(d, io);
              if (!n) return toast("맵 문자열 형식이 맞지 않습니다");
              update(() => n);
              setPending(null);
              toast("맵을 불러왔습니다");
            }}
          >
            불러오기
          </Button>
        </div>
      </Card>
      <SourceNote>근거: 교재 제3장 그림 3.4(노드 간 잠재 연결), 그림 3.6(다이애드의 방향·빈도), 그림 3.8(허브와 고립 노드), 그림 3.9(의사소통 파이프라인), 3단계 영향력 규칙, 네트워크 맵의 역할 구조를 따랐습니다. 노드 유형은 재난안전대책본부 협업기능을 썼습니다.</SourceNote>
    </>
  );

  const aside = (
    <>
      <AsideTitle>해석</AsideTitle>
      {L.length ? (
        L.map((l, i) => (
          <Note key={i} tone={l[0]} title={l[1]}>
            <p>{l[2]}</p>
          </Note>
        ))
      ) : (
        <Note>노드와 연결을 입력하면 역할과 문제 지점이 나타납니다.</Note>
      )}
      {P.n > 0 && P.mx && (
        <Note tone={P.r * 100 < cfg.reach ? "bad" : "ok"} title={`최종 도달률 ${(P.r * 100).toFixed(0)}%`}>
          <p>
            {P.r * 100 < cfg.reach
              ? `현장에서 올린 위험 정보 중 ${(100 - P.r * 100).toFixed(0)}%가 리더십에 닿기 전에 걸러지거나 늦어집니다. 손실이 가장 큰 구간(${P.mx.n}, ${P.mx.l}%)부터 직통 보고나 확인 절차를 두세요.`
              : "대부분의 정보가 리더십까지 도달합니다. 구간별 손실을 주기적으로 다시 어림하세요."}
          </p>
        </Note>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <CopyButton text={() => ch03.toText(d, cfg)} label="3장 결과 복사" />
        <span className="text-[12px] text-mut">기관 연락 체계가 담겨 있으니 공유 전에 확인하세요.</span>
      </div>
    </>
  );

  return <ToolLayout stats={stats} main={main} aside={aside} />;
}
