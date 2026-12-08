"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { packStationKey, type AggMode, type AggregateComparison, type AggregatePack } from "@/domain/aggregate";
import { isManager } from "@/domain/auth";
import { sidoLabel } from "@/domain/org";
import { useOrgDirectory } from "@/hooks/useOrgDirectory";
import { api } from "@/lib/api";
import { copyText, toast } from "@/stores/toast";
import { useAuth } from "@/stores/auth";
import { useWorkspace } from "@/stores/workspace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Accordion, Button, Card, ConfirmButton, Empty, Field, Pill } from "@/components/ui";
import { ComparisonSection } from "./ComparisonSection";
import { ScopeSection, SubmitCard } from "./SubmissionPanels";

interface AggregatePayload {
  mode: AggMode;
  packs: AggregatePack[];
  comparison: AggregateComparison;
}

/** 로그인 모드에서는 시스템 밖에서 받은 결과를 직접 모으는 기능을 접어 둔다 */
function ManualWrap({ collapsed, children }: { collapsed: boolean; children: ReactNode }) {
  if (!collapsed) return <>{children}</>;
  return (
    <Accordion title="직접 모으기 — 시스템 밖(메신저·공문)으로 받은 문자열·파일" aside="계정이 없는 관서용">
      <div className="space-y-6">{children}</div>
    </Accordion>
  );
}

export function AggregateView() {
  const { current, epoch } = useWorkspace();
  const authUser = useAuth((s) => s.user);
  const manager = !!authUser && isManager(authUser.role);
  /** 전국 관할(시스템·본청) 관리자가 소속이 없으면 제출할 곳이 없으므로 제출 카드를 뺀다 */
  const canSubmit = !!authUser && (!!authUser.sido || (authUser.role !== "admin" && authUser.role !== "hq"));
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
        lead={
          authUser
            ? manager
              ? "관할 관서가 제출한 요약이 자동으로 모여 기능별로 비교됩니다. 시스템 밖에서 받은 문자열은 아래 ‘직접 모으기’에 넣으세요."
              : "우리 관서 요약을 상급 관서(경찰서·시도청·본청)에 제출합니다."
            : "시도경찰청은 관할 경찰서를, 본청은 시도경찰청을 모아 기능별 안전 상태를 비교합니다. 각 관서에서 받은 ‘취합용 문자열’이나 백업 문자열을 붙여 넣으세요."
        }
      />

      <div className="space-y-6">
        {authUser ? (
          canSubmit && <SubmitCard user={authUser} onCopy={copyMyPack} />
        ) : (
          <Card
            title="① 우리 관서 결과 보내기"
            desc="위로 보고할 때는 아래 버튼으로 취합용 문자열을 복사해 보내세요. 업무별 상태·학습 완료 수·도구 진행률만 담기며 담당자 이름·주요 위험·메모는 서버에서 제외됩니다."
          >
            <Button onClick={copyMyPack}>취합용 문자열 복사</Button>
          </Card>
        )}

        {manager && <ScopeSection user={authUser} start={canSubmit ? 2 : 1} />}

        {(!authUser || manager) && (
          <ManualWrap collapsed={!!authUser}>
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  {authUser ? "받은 문자열·파일 모으기" : "② 받은 결과 모으기"} <Pill tone="mut">{packs.length}곳</Pill>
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

            {comp && packs.length > 0 && <ComparisonSection comp={comp} mode={mode} onMode={changeMode} step={authUser ? 0 : 3} />}
          </ManualWrap>
        )}
      </div>
    </>
  );
}
