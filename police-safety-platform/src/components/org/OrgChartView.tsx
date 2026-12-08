"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SIDO_RAW from "@/content/data/SIDO.json";
import LVROLE_RAW from "@/content/data/LVROLE.json";
import { countOrgDirectory, findStation, stationsOf, subUnitsOf } from "@/domain/org";
import {
  NPA_ORG_CHART,
  SIDO_ORG_CHARTS,
  aggregateUnitSignals,
  getSidoOrgChart,
  officialSidoName,
  type OrgPillar,
  type OrgUnit,
  type SignalFuncId,
} from "@/domain/org-chart";
import { FMAP, normalizeSignals, type SignalsData, type SignalsRecord } from "@/domain/signal";
import { FUNCTION_BASIS_NOTE, functionNameById } from "@/content/functions";
import { useOrgDirectory } from "@/hooks/useOrgDirectory";
import { api } from "@/lib/api";
import { toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, Card, Pill, cx } from "@/components/ui";

const SIDO = SIDO_RAW as string[];
const LVROLE = LVROLE_RAW as Record<string, string>;
const FUNC_NAME_BY_ID = new Map<string, string>(FMAP.map((f) => [f[0], f[1]]));

function SignalBadges({ counts }: { counts: [number, number, number, number] }) {
  const [ok, warn, bad, unset] = counts;
  if (ok + warn + bad + unset === 0) return null;
  if (ok + warn + bad === 0) return <span className="text-[11px] text-mut">미입력 {unset}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[11px] font-semibold">
      {bad > 0 && <span className="rounded bg-bad-soft px-1.5 py-0.5 text-bad">🔴 {bad}</span>}
      {warn > 0 && <span className="rounded bg-warn-soft px-1.5 py-0.5 text-warn">🟡 {warn}</span>}
      {ok > 0 && <span className="rounded bg-ok-soft px-1.5 py-0.5 text-ok">🟢 {ok}</span>}
    </span>
  );
}

function UnitCard({
  unit,
  groupLabel,
  signals,
  selectedDept,
  onSelectDept,
  compact,
}: {
  unit: OrgUnit;
  groupLabel: string;
  signals: SignalsData | null;
  selectedDept: string;
  onSelectDept: (deptValue: string, funcs?: SignalFuncId[]) => void;
  compact?: boolean;
}) {
  const deptVal = `${groupLabel} › ${unit.name}`;
  const isSelected = selectedDept === deptVal || (unit.divisions?.some((d) => selectedDept === `${unit.name} › ${d}`) ?? false);
  const counts = aggregateUnitSignals(signals, unit.funcs);
  const firstFunc = unit.funcs?.[0];

  return (
    <div
      className={cx(
        "rounded-lg border p-3 transition",
        isSelected ? "border-accent bg-accent-soft/50" : "border-line bg-surface-2",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-ink">{unit.name}</p>
          {unit.note && <p className="text-[11px] text-mut">{unit.note}</p>}
        </div>
        <SignalBadges counts={counts} />
      </div>

      {unit.divisions && unit.divisions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {unit.divisions.map((div) => {
            const divVal = `${unit.name} › ${div}`;
            const active = selectedDept === divVal;
            return (
              <button
                key={div}
                type="button"
                onClick={() => onSelectDept(divVal, unit.funcs)}
                title="이 과/담당관을 우리 소속 부서로 선택"
                className={cx(
                  "rounded border px-2 py-0.5 text-[11px] transition",
                  active
                    ? "border-accent bg-accent font-semibold text-accent-ink"
                    : "border-line bg-surface text-mut hover:border-accent hover:text-ink",
                )}
              >
                {div}
              </button>
            );
          })}
        </div>
      )}

      {!compact && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2 text-[11px]">
          <button
            type="button"
            onClick={() => onSelectDept(deptVal, unit.funcs)}
            className="font-semibold text-accent hover:underline"
          >
            {selectedDept === deptVal ? "✓ 우리 부서로 선택됨" : "우리 부서 선택"}
          </button>
          {firstFunc && (
            <Link href={`/signal#fmf-${firstFunc}`} className="text-mut hover:text-accent hover:underline">
              {FUNC_NAME_BY_ID.get(firstFunc)} 빠른 점검 →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function PillarColumn({
  pillar,
  signals,
  selectedDept,
  onSelectDept,
  compact,
}: {
  pillar: OrgPillar;
  signals: SignalsData | null;
  selectedDept: string;
  onSelectDept: (deptValue: string, funcs?: SignalFuncId[]) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <div className="border-b border-line pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-[15px] font-bold text-ink">{pillar.title}</h4>
          {pillar.rank && <Pill tone="mut">{pillar.rank}</Pill>}
        </div>
      </div>

      {pillar.direct && pillar.direct.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-mut">직속 담당관·대응단</p>
          <div className="grid gap-2">
            {pillar.direct.map((u) => (
              <UnitCard
                key={u.name}
                unit={u}
                groupLabel={pillar.title}
                signals={signals}
                selectedDept={selectedDept}
                onSelectDept={onSelectDept}
                compact={compact}
              />
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-2">
        {pillar.units.map((u) => (
          <UnitCard
            key={u.name}
            unit={u}
            groupLabel={pillar.title}
            signals={signals}
            selectedDept={selectedDept}
            onSelectDept={onSelectDept}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}

export function OrgChartView({ compact = false }: { compact?: boolean }) {
  const { meta, current, epoch, patch } = useWorkspace();
  const dir = useOrgDirectory();

  const [selectedOverride, setSelectedOverride] = useState<string | null>(null);
  const [selectedPs, setSelectedPs] = useState<string>("");
  const [signals, setSignals] = useState<SignalsData | null>(null);

  const selected = selectedOverride ?? (meta?.sido || "본청");

  useEffect(() => {
    if (!current?.id) return;
    let alive = true;
    api<SignalsRecord>("/api/signals")
      .then((r) => {
        if (alive) setSignals(normalizeSignals(r));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [current?.id, epoch]);

  const selectUnitAsDept = async (sidoCode: string, deptValue: string, funcs?: SignalFuncId[]) => {
    const fnNames = (funcs ?? []).map((id) => functionNameById(id)).filter(Boolean);
    const nextPatch: Parameters<typeof patch>[0]["meta"] = {
      sido: sidoCode,
      dept: deptValue,
      ...(sidoCode === "본청" ? { ps: "", sub: "" } : {}),
      ...(fnNames.length ? { fns: fnNames, fn: fnNames[0] } : {}),
    };
    try {
      await patch({ meta: nextPatch });
      const fnMsg = fnNames.length ? ` (담당 기능 ${fnNames.length}개 자동 연동)` : "";
      toast(`${officialSidoName(sidoCode)} · ${deptValue}(으)로 소속을 설정했습니다${fnMsg}`);
    } catch {
      toast("소속을 저장하지 못했습니다");
    }
  };

  const selectStation = async (sidoCode: string, ps: string, sub = "") => {
    try {
      await patch({
        meta: {
          sido: sidoCode,
          ps,
          sub,
          dept: "",
          ...(sub ? { fns: ["지역경찰(지구대·파출소)"], fn: "지역경찰(지구대·파출소)" } : {}),
        },
      });
      toast(`${officialSidoName(sidoCode)} › ${ps}${sub ? ` › ${sub}` : ""}(으)로 소속을 설정했습니다`);
    } catch {
      toast("관서 소속을 저장하지 못했습니다");
    }
  };

  const sidoChart = selected !== "본청" ? getSidoOrgChart(selected) : null;
  const stations = selected !== "본청" ? stationsOf(dir, selected) : [];
  const psCandidate = selectedPs || (meta?.sido === selected ? meta.ps : "");
  const activePs = selected !== "본청" && stations.length ? findStation(dir, selected, psCandidate) || stations[0] || "" : "";
  const subUnits = selected !== "본청" && activePs ? subUnitsOf(dir, selected, activePs) : [];
  const orgCounts = countOrgDirectory(dir);

  const myDept = meta?.sido === selected ? meta.dept : "";
  const lv = meta?.lv || "";

  const body = (
    <div className="space-y-6">
      {/* 기관 선택 바 (경찰청 본청 + 18개 시도경찰청) */}
      <Card
        title="기관 선택 (경찰청 본청 · 18개 시·도경찰청)"
        desc="경찰청 본청과 전국 18개 시·도경찰청의 직제별 조직구성도(차장·본부·부·국·과)를 확인하고 우리 소속 부서를 바로 고를 수 있습니다."
        actions={
          <span className="text-[12px] text-mut">
            전국 경찰서 {orgCounts.stations}곳 · 지구대·파출소 {orgCounts.subUnits}곳 연동
          </span>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedOverride("본청");
                setSelectedPs("");
              }}
              className={cx(
                "rounded-lg border px-3.5 py-2 text-[14px] font-semibold transition",
                selected === "본청"
                  ? "border-accent bg-accent text-accent-ink"
                  : meta?.sido === "본청"
                    ? "border-accent/60 bg-accent-soft text-accent"
                    : "border-line bg-surface-2 text-ink hover:border-accent",
              )}
            >
              🏛️ 경찰청(본청)
              {meta?.sido === "본청" && <span className="ml-1.5 text-[11px] opacity-85">(우리 소속)</span>}
            </button>
            <span className="text-[12px] text-mut">→ 산하 18개 시·도경찰청</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 lg:grid-cols-9">
            {SIDO.map((code) => {
              const isSelected = selected === code;
              const isMine = meta?.sido === code;
              const psCount = stationsOf(dir, code).length;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setSelectedOverride(code);
                    setSelectedPs("");
                  }}
                  className={cx(
                    "flex flex-col items-center rounded-lg border px-2 py-2 text-center transition",
                    isSelected
                      ? "border-accent bg-accent text-accent-ink"
                      : isMine
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-line bg-surface-2 text-ink hover:border-accent",
                  )}
                >
                  <span className="text-[13px] font-semibold">{code}</span>
                  <span className={cx("text-[10px]", isSelected ? "text-accent-ink/80" : "text-mut")}>
                    {psCount ? `서 ${psCount}` : "시도청"}
                    {isMine && !isSelected ? " · 내 소속" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* 선택된 기관 조직구성도 */}
      {selected === "본청" ? (
        <div className="space-y-6">
          <Card
            title={
              <span className="flex flex-wrap items-center gap-2">
                <span>{NPA_ORG_CHART.name} 공식 조직구성도</span>
                <Pill tone="ok">{NPA_ORG_CHART.head} ({NPA_ORG_CHART.headRank})</Pill>
              </span>
            }
            desc={NPA_ORG_CHART.sourceNote}
            actions={
              <Button
                size="sm"
                variant={meta?.sido === "본청" ? "ghost" : "primary"}
                onClick={() => patch({ meta: { sido: "본청", ps: "", sub: "" } }).then(() => toast("우리 관서를 경찰청(본청)으로 설정했습니다"))}
              >
                {meta?.sido === "본청" ? "✓ 우리 소속: 경찰청(본청)" : "우리 소속을 본청으로 설정"}
              </Button>
            }
          >
            {/* 청장 보좌기관 */}
            <div className="mb-5 rounded-xl border border-line bg-surface-2 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-lg bg-sidebar px-3 py-1.5 text-[14px] font-bold text-white">
                  {NPA_ORG_CHART.head} ({NPA_ORG_CHART.headRank})
                </span>
                <span className="text-[12px] text-mut">청장 직속 보좌기관</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {NPA_ORG_CHART.staff.map((u) => (
                  <UnitCard
                    key={u.name}
                    unit={u}
                    groupLabel="청장 직속"
                    signals={signals}
                    selectedDept={myDept}
                    onSelectDept={(dept, funcs) => selectUnitAsDept("본청", dept, funcs)}
                    compact={compact}
                  />
                ))}
              </div>
            </div>

            {/* 차장 & 국가수사본부 2축 */}
            <div className="grid gap-4 lg:grid-cols-2">
              {NPA_ORG_CHART.pillars.map((pillar) => (
                <PillarColumn
                  key={pillar.id}
                  pillar={pillar}
                  signals={signals}
                  selectedDept={myDept}
                  onSelectDept={(dept, funcs) => selectUnitAsDept("본청", dept, funcs)}
                  compact={compact}
                />
              ))}
            </div>
          </Card>

          <Card title="소속기관 (부속기관 5곳)" desc="교육·연구·의료 지원 기관입니다. 클릭하면 소속 부서로 바로 선택할 수 있습니다.">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {NPA_ORG_CHART.affiliated.map((aff) => {
                const deptVal = `부속기관 › ${aff.name}`;
                const active = myDept === deptVal;
                return (
                  <button
                    key={aff.name}
                    type="button"
                    onClick={() => selectUnitAsDept("본청", deptVal, aff.funcs)}
                    className={cx(
                      "flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition",
                      active ? "border-accent bg-accent-soft" : "border-line bg-surface-2 hover:border-accent",
                    )}
                  >
                    <span className="text-[14px] font-semibold text-ink">{aff.name}</span>
                    <span className="text-[12px] text-mut">
                      {aff.kind} · {aff.location}
                    </span>
                    <SignalBadges counts={aggregateUnitSignals(signals, aff.funcs)} />
                  </button>
                );
              })}
            </div>
          </Card>

          <Card title="시·도경찰청 (18개)" desc="원하는 시·도경찰청을 누르면 해당 시도청의 부·과 조직구성도와 관할 경찰서 목록이 열립니다.">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {SIDO_ORG_CHARTS.map((c) => {
                const psLen = stationsOf(dir, c.code).length;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      setSelectedOverride(c.code);
                      setSelectedPs("");
                    }}
                    className="flex flex-col gap-1 rounded-lg border border-line bg-surface-2 p-3 text-left transition hover:border-accent hover:bg-accent-soft/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-ink">{c.officialName}</span>
                      <Pill tone="mut">{c.headRank}</Pill>
                    </div>
                    <span className="text-[12px] text-mut">{c.structureLabel}</span>
                    {psLen > 0 && <span className="text-[11px] text-accent">관할 경찰서 {psLen}곳 →</span>}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      ) : sidoChart ? (
        <div className="space-y-6">
          <Card
            title={
              <span className="flex flex-wrap items-center gap-2">
                <span>{sidoChart.officialName} 조직구성도</span>
                <Pill tone="ok">{sidoChart.headRank}</Pill>
              </span>
            }
            desc={sidoChart.structureLabel}
            actions={
              <Button
                size="sm"
                variant={meta?.sido === sidoChart.code && !meta?.ps ? "ghost" : "primary"}
                onClick={() => selectStation(sidoChart.code, "", "")}
              >
                {meta?.sido === sidoChart.code && !meta?.ps ? `✓ 우리 소속: ${sidoChart.officialName}` : "이 시·도경찰청으로 소속 설정"}
              </Button>
            }
          >
            {sidoChart.note && <p className="mb-4 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-mut">{sidoChart.note}</p>}

            {/* 청장 직속 보좌 */}
            <div className="mb-5 rounded-xl border border-line bg-surface-2 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-lg bg-sidebar px-3 py-1.5 text-[14px] font-bold text-white">
                  {sidoChart.officialName}장 ({sidoChart.headRank})
                </span>
                <span className="text-[12px] text-mut">직속 보좌·상황실</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {sidoChart.staff.map((u) => (
                  <UnitCard
                    key={u.name}
                    unit={u}
                    groupLabel="청장 직속"
                    signals={signals}
                    selectedDept={myDept}
                    onSelectDept={(dept, funcs) => selectUnitAsDept(sidoChart.code, dept, funcs)}
                    compact={compact}
                  />
                ))}
              </div>
            </div>

            {/* 차장/부/직속과 */}
            <div className={cx("grid gap-4", sidoChart.pillars.length === 1 ? "lg:grid-cols-1" : "lg:grid-cols-3")}>
              {sidoChart.pillars.map((pillar) => (
                <PillarColumn
                  key={pillar.id}
                  pillar={pillar}
                  signals={signals}
                  selectedDept={myDept}
                  onSelectDept={(dept, funcs) => selectUnitAsDept(sidoChart.code, dept, funcs)}
                  compact={compact}
                />
              ))}
            </div>

            {sidoChart.directUnits && sidoChart.directUnits.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <span className="text-[12px] font-semibold text-mut">직할대:</span>
                {sidoChart.directUnits.map((du) => {
                  const deptVal = `직할대 › ${du}`;
                  const active = myDept === deptVal;
                  return (
                    <button
                      key={du}
                      type="button"
                      onClick={() =>
                        selectUnitAsDept(
                          sidoChart.code,
                          deptVal,
                          /경비|특공대|기동단|기동대/.test(du) ? ["gd"] : /고속도로/.test(du) ? ["lt"] : ["cp"],
                        )
                      }
                      className={cx(
                        "rounded-full border px-2.5 py-1 text-[12px] transition",
                        active ? "border-accent bg-accent font-semibold text-accent-ink" : "border-line bg-surface-2 text-ink hover:border-accent",
                      )}
                    >
                      {du}
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* 산하 경찰서 → 지구대·파출소 드릴다운 */}
          <Card
            title={`${sidoChart.officialName} 산하 경찰서 (${stations.length}곳) → 지구대·파출소`}
            desc="경찰서를 누르면 관할 지구대·파출소 목록이 표시되며, 바로 우리 관서 소속으로 지정할 수 있습니다."
          >
            {stations.length ? (
              <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                <div>
                  <p className="mb-2 text-[12px] font-semibold text-mut">경찰서 선택</p>
                  <div className="flex max-h-72 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {stations.map((ps) => {
                      const active = activePs === ps;
                      const isMine = meta?.sido === selected && findStation(dir, selected, meta.ps) === ps;
                      const cnt = subUnitsOf(dir, selected, ps).length;
                      return (
                        <button
                          key={ps}
                          type="button"
                          onClick={() => setSelectedPs(ps)}
                          className={cx(
                            "rounded-md border px-2.5 py-1 text-[12px] transition",
                            active
                              ? "border-accent bg-accent font-semibold text-accent-ink"
                              : isMine
                                ? "border-accent bg-accent-soft text-accent"
                                : "border-line bg-surface-2 text-ink hover:border-accent",
                          )}
                        >
                          {ps}
                          {cnt > 0 && <span className="ml-1 opacity-75">{cnt}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg border border-line bg-surface-2 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[15px] font-bold text-ink">{activePs || "경찰서"}</p>
                      <p className="text-[12px] text-mut">관할 지구대·파출소 {subUnits.length}곳</p>
                    </div>
                    {activePs && (
                      <Button size="sm" variant="ghost" onClick={() => selectStation(sidoChart.code, activePs, "")}>
                        이 경찰서로 소속 설정
                      </Button>
                    )}
                  </div>

                  {subUnits.length ? (
                    <div className="space-y-3">
                      {["지구대", "파출소"].map((kind) => {
                        const list = subUnits.filter((x) => x[1] === kind);
                        if (!list.length) return null;
                        return (
                          <div key={kind}>
                            <p className="mb-1.5 text-[11px] font-semibold text-mut">
                              {kind} ({list.length})
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {list.map(([name]) => {
                                const isMine = meta?.sido === selected && meta?.ps === activePs && meta?.sub === name;
                                return (
                                  <button
                                    key={name}
                                    type="button"
                                    onClick={() => selectStation(sidoChart.code, activePs, name)}
                                    title="클릭해 우리 관서 소속으로 설정"
                                    className={cx(
                                      "rounded border px-2 py-1 text-[12px] transition",
                                      isMine
                                        ? "border-accent bg-accent font-semibold text-accent-ink"
                                        : "border-line bg-surface text-ink hover:border-accent",
                                    )}
                                  >
                                    {name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[13px] text-mut">등록된 지구대·파출소 정보가 없습니다.</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[14px] text-mut">경찰서 목록을 불러오는 중입니다…</p>
            )}
          </Card>
        </div>
      ) : null}

      {/* 현재 소속 안내 & 출처 */}
      <Card>
        <div className="space-y-2 text-[13px] text-mut">
          <p>
            <b className="text-ink">현재 내 소속:</b>{" "}
            {meta?.sido ? `${officialSidoName(meta.sido)}${meta.ps ? ` › ${meta.ps}` : ""}${meta.sub ? ` › ${meta.sub}` : ""}${meta.dept ? ` · ${meta.dept}` : ""}` : "미설정"}{" "}
            {lv && <Pill tone="ok">{lv}</Pill>}
          </p>
          {lv && LVROLE[lv] && (
            <p>
              <b>{lv} 진단 관점:</b> {LVROLE[lv]}
            </p>
          )}
          <p>{FUNCTION_BASIS_NOTE}</p>
          <p>
            조직구성도 기준:{" "}
            <a href={NPA_ORG_CHART.sourceUrl} target="_blank" rel="noreferrer" className="text-accent underline">
              경찰청 누리집 조직구성도(orginfo01.jsp)
            </a>{" "}
            및 「경찰청과 그 소속기관 직제」 시행규칙 · 세부 과·팀 명칭은 직제 개정에 따라 변동될 수 있으며, 세부 설정은{" "}
            <Link href="/settings" className="text-accent underline">
              설정 화면
            </Link>
            에서 조정할 수 있습니다.
          </p>
        </div>
      </Card>
    </div>
  );

  if (compact) return body;

  return (
    <>
      <PageHeader
        eyebrow="조직구성도"
        title="경찰청 · 18개 시·도경찰청 조직구성도"
        lead="경찰청 본청(차장·국가수사본부)과 전국 18개 시·도경찰청의 직제 편제를 한눈에 보고, 부서별 현장 위험 점검 상태를 확인하거나 우리 소속 부서를 바로 선택하세요."
      />
      {body}
    </>
  );
}
