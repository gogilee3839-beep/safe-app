"use client";
import { useEffect, useRef, useState } from "react";
import { NCH } from "@/content/chapters";
import {
  AGG_MODE_LABELS,
  packStationKey,
  type AggMode,
  type AggregateComparison,
  type AggregatePack,
} from "@/domain/aggregate";
import { sidoLabel } from "@/domain/org";
import { FMAP } from "@/domain/signal";
import { useOrgDirectory } from "@/hooks/useOrgDirectory";
import { api } from "@/lib/api";
import { copyText, toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, Card, ConfirmButton, CopyButton, Empty, Field, Output, Pill, cx } from "@/components/ui";

interface AggregatePayload {
  mode: AggMode;
  packs: AggregatePack[];
  comparison: AggregateComparison;
}

export function AggregateView() {
  const { current, epoch } = useWorkspace();
  const dir = useOrgDirectory();

  const [state, setState] = useState<AggregatePayload | null>(null);
  const [inputText, setInputText] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!current?.id) return;
    let alive = true;
    api<AggregatePayload>("/api/aggregate/packs")
      .then((r) => {
        if (alive) setState(r);
      })
      .catch(() => toast("취합 데이터를 불러오지 못했습니다"));
    return () => {
      alive = false;
    };
  }, [current?.id, epoch]);

  const copyMyPack = async () => {
    try {
      const r = await api<{ json: string }>("/api/aggregate/pack");
      await copyText(r.json);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const addFromText = async () => {
    if (!inputText.trim()) return toast("문자열을 먼저 붙여 넣으세요");
    setBusy(true);
    try {
      const r = await api<AggregatePayload & { added: number; invalid: number }>("/api/aggregate/packs", {
        method: "POST",
        json: { text: inputText },
      });
      setState({ mode: r.mode, packs: r.packs, comparison: r.comparison });
      setInputText("");
      toast("관서 결과를 추가했습니다");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const addSelf = async () => {
    setBusy(true);
    try {
      const r = await api<AggregatePayload & { added: number }>("/api/aggregate/packs", {
        method: "POST",
        json: { includeSelf: true },
      });
      setState({ mode: r.mode, packs: r.packs, comparison: r.comparison });
      toast("우리 관서 결과를 넣었습니다");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const addFromFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setBusy(true);
    try {
      const texts = await Promise.all(Array.from(files).map((f) => f.text()));
      const r = await api<AggregatePayload & { added: number; invalid: number }>("/api/aggregate/packs", {
        method: "POST",
        json: { inputs: texts },
      });
      setState({ mode: r.mode, packs: r.packs, comparison: r.comparison });
      toast(`${r.added}곳을 넣었습니다${r.invalid ? ` · ${r.invalid}개는 형식이 맞지 않습니다` : ""}`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const changeMode = async (mode: AggMode) => {
    try {
      const r = await api<AggregatePayload>("/api/aggregate/packs", { method: "PATCH", json: { mode } });
      setState(r);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const removeOne = async (index: number) => {
    try {
      const r = await api<AggregatePayload>(`/api/aggregate/packs?index=${index}`, { method: "DELETE" });
      setState(r);
      toast("관서 결과를 뺐습니다");
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const clearAll = async () => {
    try {
      const r = await api<AggregatePayload>("/api/aggregate/packs?all=1", { method: "DELETE" });
      setState(r);
      toast("모은 결과를 모두 지웠습니다");
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const packs = state?.packs ?? [];
  const mode = state?.mode ?? "org";
  const comp = state?.comparison;

  return (
    <>
      <PageHeader
        eyebrow="취합·비교"
        title="여러 관서의 현장 위험 점검 모아 보기"
        lead="시도경찰청은 관할 경찰서를, 본청은 시도경찰청을 모아 기능별 안전 상태를 비교합니다. 각 관서에서 받은 ‘취합용 문자열’이나 백업 문자열을 붙여 넣으세요."
      />

      <div className="space-y-6">
        <Card
          title="① 우리 관서 결과 보내기"
          desc="위로 보고할 때는 아래 버튼으로 취합용 문자열을 복사해 보내세요. 업무별 상태·학습 완료 수·도구 진행률만 담기며 담당자 이름·주요 위험·메모는 서버에서 제외됩니다."
        >
          <Button onClick={copyMyPack}>취합용 문자열 복사</Button>
        </Card>

        <Card
          title={
            <span className="inline-flex items-center gap-2">
              ② 받은 결과 모으기 <Pill tone="mut">{packs.length}곳</Pill>
            </span>
          }
          desc="같은 관서명·같은 날짜로 다시 넣으면 새 것으로 바뀝니다."
        >
          <Field label="받은 문자열 붙여 넣기 (한 번에 한 관서)">
            {(id) => (
              <textarea
                id={id}
                rows={4}
                className="field"
                value={inputText}
                placeholder="여기에 취합용 문자열 또는 백업 문자열을 붙여 넣으세요"
                onChange={(e) => setInputText(e.target.value)}
              />
            )}
          </Field>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button disabled={busy} onClick={addFromText}>
              추가
            </Button>
            <Button variant="ghost" disabled={busy} onClick={addSelf}>
              우리 관서도 넣기
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.json,text/plain,application/json"
              multiple
              className="hidden"
              onChange={(e) => addFromFiles(e.target.files)}
            />
            <Button variant="ghost" disabled={busy} onClick={() => fileRef.current?.click()}>
              텍스트·JSON 파일 여러 개 불러오기
            </Button>
          </div>

          <div className="mt-4">
            {packs.length ? (
              <>
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {packs.map((p, i) => {
                    const pk = packStationKey(p, dir);
                    const sub = [sidoLabel(p.sido), pk && pk !== p.org ? pk : "", p.lv, p.date].filter(Boolean).join(" · ");
                    return (
                      <li key={`${p.org}-${p.date}-${i}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <span className="font-semibold text-ink">{p.org || "(관서명 없음)"}</span>
                          {sub && <span className="ml-2 text-[13px] text-mut">{sub}</span>}
                        </div>
                        <Button variant="danger" size="sm" onClick={() => removeOne(i)}>
                          빼기
                        </Button>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-3">
                  <ConfirmButton size="sm" confirmLabel="한 번 더 누르면 모두 지움" onConfirm={clearAll}>
                    모두 지우기
                  </ConfirmButton>
                </div>
              </>
            ) : (
              <Empty>아직 모은 결과가 없습니다. ‘우리 관서도 넣기’를 눌러 바로 비교 화면을 시험해 볼 수 있습니다.</Empty>
            )}
          </div>
        </Card>

        {comp && packs.length > 0 && (
          <>
            <Card
              title="③ 기능별 비교"
              desc="경찰서는 관할 지구대·파출소를 ‘관서별’로, 시도경찰청은 관할 경찰서를 ‘경찰서별’로, 경찰청(본청)은 ‘시도경찰청별’로 보면 됩니다."
            >
              <div role="group" aria-label="묶기 기준" className="mb-4 inline-flex overflow-hidden rounded-lg border border-line bg-surface-2">
                {(["org", "ps", "sido"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => changeMode(m)}
                    className={cx(
                      "border-r border-line px-3 py-1.5 text-[14px] font-medium transition last:border-r-0",
                      mode === m ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft",
                    )}
                  >
                    {AGG_MODE_LABELS[m]}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line bg-surface-2">
                      <th className="sticky left-0 z-10 bg-surface-2 px-3 py-2.5 font-semibold text-ink">기능</th>
                      {comp.columns.map((c) => (
                        <th key={c.key} className="px-3 py-2.5 font-semibold text-ink">
                          <div>{c.header}</div>
                          {c.sub && <div className="text-[11px] font-normal text-mut">{c.sub}</div>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {FMAP.map((f) => (
                      <tr key={f[0]} className="hover:bg-surface-2/60">
                        <th className="sticky left-0 bg-surface px-3 py-2 font-medium text-ink">{f[1]}</th>
                        {comp.columns.map((c) => {
                          const cnt = c.byFunc[f[0]] ?? [0, 0, 0, 0];
                          const has = cnt[0] + cnt[1] + cnt[2] > 0;
                          return (
                            <td key={c.key} className="px-3 py-2">
                              {has ? (
                                <span className="inline-flex flex-wrap gap-1">
                                  {cnt[2] > 0 && <Pill tone="bad">{cnt[2]}</Pill>}
                                  {cnt[1] > 0 && <Pill tone="warn">{cnt[1]}</Pill>}
                                  {cnt[0] > 0 && <Pill tone="ok">{cnt[0]}</Pill>}
                                </span>
                              ) : (
                                <span className="text-mut">미입력</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr className="bg-surface-2/70 font-medium">
                      <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">학습 완료(평균)</th>
                      {comp.columns.map((c) => (
                        <td key={c.key} className="px-3 py-2 tabular-nums">
                          {c.avgLearned}/{NCH}장
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-surface-2/70 font-medium">
                      <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">도구 진행(평균)</th>
                      {comp.columns.map((c) => (
                        <td key={c.key} className="px-3 py-2 tabular-nums">
                          {c.avgProgress}%
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-surface-2/70 font-medium">
                      <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">현장 위험 점검률(평균)</th>
                      {comp.columns.map((c) => (
                        <td key={c.key} className="px-3 py-2 tabular-nums text-accent">
                          {c.inspectionRate}%
                          <span className="ml-1 text-[11px] font-normal text-mut">(발굴 {c.discoveryCount}건)</span>
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-surface-2/70 font-medium">
                      <th className="sticky left-0 bg-surface-2/90 px-3 py-2 text-ink">개선·환류 도구(6·10·12장)</th>
                      {comp.columns.map((c) => (
                        <td key={c.key} className="px-3 py-2 tabular-nums text-ok">
                          {c.actionToolAvg}%
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-3 space-y-1.5 text-[12px] text-mut">
                <div className="flex flex-wrap items-center gap-2">
                  <span>칸의 숫자는 업무 개수입니다:</span>
                  <Pill tone="bad">바로 손봐야 함</Pill>
                  <Pill tone="warn">빈틈 있음</Pill>
                  <Pill tone="ok">괜찮음</Pill>
                </div>
                <p>
                  <b className="text-ink">과소보고 방지 안내:</b> 빨강·노랑 건수가 많다고 나쁜 관서가 아닙니다.{" "}
                  <b>현장 위험 점검률</b>과 <b>개선·환류 도구(6·10·12장) 진행률</b>이 함께 높다면 위험을 숨기지 않고 솔직히 발굴해 개선으로 옮기는 건강한 안전문화 신호입니다.
                </p>
              </div>
            </Card>

            <Card title="④ 지원이 필요한 곳">
              {comp.funcRank.length ? (
                <ol className="list-decimal space-y-1.5 pl-5 text-[14px]">
                  {comp.funcRank.map((x) => (
                    <li key={x.funcId}>
                      <b>{x.funcName}</b> — 바로 손봐야 함 <span className="font-semibold text-bad">{x.counts[2]}건</span> · 빈틈 있음{" "}
                      <span className="font-semibold text-warn">{x.counts[1]}건</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[14px] text-mut">빈틈 있음·바로 손봐야 함으로 표시된 업무가 없습니다.</p>
              )}

              {comp.urgentItems.length > 0 && (
                <div className="mt-5 border-t border-line pt-4">
                  <h4 className="mb-2 text-[14px] font-semibold text-ink">여러 관서에서 ‘바로 손봐야 함’인 업무</h4>
                  <ol className="list-decimal space-y-1.5 pl-5 text-[14px]">
                    {comp.urgentItems.slice(0, 8).map((u) => (
                      <li key={u.label}>
                        <b>{u.label}</b> — {u.orgs.length}곳 <span className="text-mut">({u.orgs.join(", ")})</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <p className="mt-4 text-[12px] text-mut">
                상태는 각 관서가 스스로 판단한 값이라 관서마다 기준이 다를 수 있습니다. 위험을 많이 찾아 개선 과제(6·10·12장)로 연결할수록 성숙한 안전문화이므로, 건수만으로 관서를 평가하지 말고 지원·협의 대상을 찾는 참고 자료로 쓰세요.
              </p>
            </Card>

            <Card title="⑤ 취합 결과" actions={<CopyButton text={comp.text} label="취합 결과 복사" />}>
              <Output text={comp.text} />
            </Card>
          </>
        )}
      </div>
    </>
  );
}
