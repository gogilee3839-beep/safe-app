"use client";
import { useState } from "react";
import Link from "next/link";
import SIDO from "@/content/data/SIDO.json";
import LVROLE from "@/content/data/LVROLE.json";
import {
  PROFILE_ROLE_PRESETS,
  SAFETY_FUNCTION_NAMES,
  normalizeFunctionList,
  rolePresetFnNames,
  type ProfileRolePreset,
} from "@/content/functions";
import { deriveLevel, orgPath, stationsOf, subUnitsOf } from "@/domain/org";
import { buildSuggestedOrgName, deptOptionsFor, officialSidoName, shortDeptLabel } from "@/domain/org-chart";
import type { OrgMeta, Profile, ProfileSummary, WorkspacePatch } from "@/domain/workspace";
import { useOrgDirectory } from "@/hooks/useOrgDirectory";
import { toast } from "@/stores/toast";
import { useWorkspace } from "@/stores/workspace";
import { Button, Chip, Field, Pill, cx } from "@/components/ui";

interface QuickSetupFormProps {
  meta: OrgMeta;
  current: Profile;
  profiles: Profile[];
  profileSummaries: ProfileSummary[];
  isConfigured: boolean;
  focusAdd: boolean;
  onPatch: (p: WorkspacePatch) => Promise<void>;
  onSwitch: (id: string) => Promise<void>;
  onAdd: (name: string, opts?: { inheritFromCurrent?: boolean; fns?: string[] }) => Promise<void>;
  onClose: () => void;
}

function QuickSetupForm({
  meta,
  current,
  profiles,
  profileSummaries,
  isConfigured,
  focusAdd,
  onPatch,
  onSwitch,
  onAdd,
  onClose,
}: QuickSetupFormProps) {
  const dir = useOrgDirectory();
  const [m, setM] = useState<OrgMeta>(meta);
  const [manualPs, setManualPs] = useState(false);
  const [newName, setNewName] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<ProfileRolePreset | null>(null);
  const [inheritOrg, setInheritOrg] = useState(isConfigured);
  const [busyAdd, setBusyAdd] = useState(false);

  const summaryMap = new Map(profileSummaries.map((s) => [s.id, s]));

  const saveMany = (p: Partial<Omit<OrgMeta, "lv">>) => {
    const prevSuggested = buildSuggestedOrgName(m);
    const nextRaw: OrgMeta = { ...m, ...p, lv: "" };
    nextRaw.lv = deriveLevel(nextRaw);

    let metaPatch: Partial<Omit<OrgMeta, "lv">> = p;
    if (("sido" in p || "ps" in p || "sub" in p || "dept" in p) && !("org" in p)) {
      const nextSuggested = buildSuggestedOrgName(nextRaw);
      if (nextSuggested && (!m.org.trim() || m.org.trim() === prevSuggested)) {
        nextRaw.org = nextSuggested;
        metaPatch = { ...p, org: nextSuggested };
      }
    }

    setM(nextRaw);
    onPatch({ meta: metaPatch }).catch(() => toast("설정을 저장하지 못했습니다"));
  };

  const stations = stationsOf(dir, m.sido);
  const psInList = stations.includes(m.ps);
  const psManual = manualPs || (!!m.ps && !!dir && !psInList);
  const subs = psInList ? subUnitsOf(dir, m.sido, m.ps) : [];
  const showStation = !!m.sido && m.sido !== "본청";
  const currentLv = deriveLevel(m);
  const deptOpts = deptOptionsFor(m.sido, currentLv);
  const deptGroups = [...new Set(deptOpts.map((o) => o.group))];
  const selectedFns = normalizeFunctionList(m.fns, m.fn);
  const roleDesc = (LVROLE as Record<string, string>)[m.lv];

  const toggleFn = (name: string) => {
    const next = selectedFns.includes(name) ? selectedFns.filter((x) => x !== name) : [...selectedFns, name];
    saveMany({ fns: next, fn: next[0] ?? "" });
  };

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return toast("담당자 보직·이름을 입력하세요");
    setBusyAdd(true);
    try {
      const fns = selectedPreset && selectedPreset.label === clean ? rolePresetFnNames(selectedPreset) : undefined;
      await onAdd(clean, { inheritFromCurrent: inheritOrg, fns });
      setNewName("");
      setSelectedPreset(null);
      toast(`${clean} 담당자를 추가하고 전환했습니다`);
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusyAdd(false);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-accent/40 bg-surface p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent">
            {isConfigured ? "담당자 · 소속 설정" : "1단계 초기 설정"}
          </span>
          <h2 className="mt-1.5 text-[18px] font-bold text-ink">시작하기 · 담당자 및 소속 관서 설정</h2>
          <p className="text-[13px] text-mut">
            보직과 소속 관서·부서를 고르면 기관명과 담당 안전 기능이 자동으로 채워지며, 즉시 저장됩니다.
          </p>
        </div>
        {isConfigured && (
          <Button variant="subtle" size="sm" onClick={onClose}>
            접기 ▴
          </Button>
        )}
      </div>

      <div className="space-y-5">
        {/* ① 담당자 선택 · 빠른 추가 */}
        <div className="rounded-lg bg-surface-2 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14px] font-semibold text-ink">① 담당자 선택 · 빠른 추가</p>
            <span className="text-[12px] text-mut">개인정보 보호를 위해 실명 대신 보직·팀명을 권장합니다</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {profiles.map((p) => {
              const sum = summaryMap.get(p.id);
              const active = p.id === current.id;
              const subHint = sum ? [shortDeptLabel(sum.dept) || sum.org, `${sum.avgProgress}%`].filter(Boolean).join(" · ") : "";
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={async () => {
                    if (active) return;
                    await onSwitch(p.id);
                    toast(`${p.name}(으)로 전환했습니다`);
                  }}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] transition",
                    active
                      ? "border-accent bg-accent-soft font-semibold text-accent"
                      : "border-line bg-surface text-ink hover:border-accent",
                  )}
                >
                  <span>{p.name}</span>
                  {active ? (
                    <span className="text-[11px]">[사용 중]</span>
                  ) : subHint ? (
                    <span className="text-[11px] text-mut">({subHint})</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] font-medium text-mut">보직 프리셋</span>
            {PROFILE_ROLE_PRESETS.map((pr) => {
              const picked = selectedPreset?.id === pr.id && newName.trim() === pr.label;
              return (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => {
                    setSelectedPreset(pr);
                    setNewName(pr.label);
                  }}
                  className={cx(
                    "rounded-md border px-2 py-1 text-[12px] transition",
                    picked
                      ? "border-accent bg-accent-soft font-semibold text-accent"
                      : "border-line bg-surface text-ink hover:border-accent",
                  )}
                >
                  + {pr.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAddProfile} className="mt-3 flex flex-wrap items-center gap-2.5">
            <input
              className="field max-w-xs"
              placeholder="새 보직·팀명 입력 (예: 생활안전과 안전담당)"
              aria-label="새 담당자 이름"
              autoFocus={focusAdd}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <label className="flex cursor-pointer items-center gap-1.5 text-[13px] text-ink">
              <input
                type="checkbox"
                checked={inheritOrg}
                onChange={(e) => setInheritOrg(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>현재 관서 소속·기준값 복사</span>
            </label>
            <Button type="submit" size="sm" disabled={busyAdd}>
              {busyAdd ? "추가 중…" : "담당자 추가"}
            </Button>
          </form>
        </div>

        {/* ② 소속 관서 · 부서 */}
        <div className="border-t border-line pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14px] font-semibold text-ink">② 소속 관서 · 부서 (선택 시 기관명·기능 자동 완성)</p>
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              {m.lv ? <Pill tone="ok">우리 관서 단계: {m.lv}</Pill> : <Pill>관서를 선택하세요</Pill>}
              {roleDesc && <span className="hidden text-mut sm:inline">{roleDesc}</span>}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="시·도경찰청 (본청)">
              {(id) => (
                <select
                  id={id}
                  className="field"
                  value={m.sido}
                  onChange={(e) => {
                    setManualPs(false);
                    saveMany({ sido: e.target.value, ps: "", sub: "", dept: "" });
                  }}
                >
                  <option value="">선택</option>
                  <option value="본청">경찰청(본청)</option>
                  {(SIDO as string[]).map((x) => (
                    <option key={x} value={x}>
                      {officialSidoName(x)}
                    </option>
                  ))}
                </select>
              )}
            </Field>

            {showStation && (
              <Field label="경찰서" hint={stations.length ? `${stations.length}곳` : dir ? undefined : "목록 불러오는 중…"}>
                {(id) =>
                  psManual ? (
                    <div className="flex gap-1.5">
                      <input
                        id={id}
                        className="field"
                        value={m.ps}
                        placeholder="경찰서 이름 직접 입력"
                        onChange={(e) => setM((x) => ({ ...x, ps: e.target.value }))}
                        onBlur={(e) => e.target.value !== meta.ps && saveMany({ ps: e.target.value, sub: "", dept: "" })}
                      />
                      <Button
                        variant="subtle"
                        size="sm"
                        onClick={() => {
                          setManualPs(false);
                          saveMany({ ps: "", sub: "", dept: "" });
                        }}
                      >
                        목록
                      </Button>
                    </div>
                  ) : (
                    <select
                      id={id}
                      className="field"
                      value={psInList ? m.ps : ""}
                      onChange={(e) => {
                        if (e.target.value === "__manual") {
                          setManualPs(true);
                          saveMany({ ps: "", sub: "", dept: "" });
                        } else {
                          saveMany({ ps: e.target.value, sub: "", dept: "" });
                        }
                      }}
                    >
                      <option value="">선택 안 함 (시도경찰청 근무)</option>
                      {stations.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                      <option value="__manual">목록에 없음 — 직접 입력</option>
                    </select>
                  )
                }
              </Field>
            )}

            {showStation && m.ps && (
              <Field label="지구대·파출소" hint={subs.length ? `관할 ${subs.length}곳` : undefined}>
                {(id) =>
                  psInList ? (
                    <select
                      id={id}
                      className="field"
                      value={m.sub}
                      onChange={(e) => {
                        const subVal = e.target.value;
                        if (subVal && !selectedFns.length) {
                          saveMany({ sub: subVal, dept: "", fns: ["범죄예방대응국"], fn: "범죄예방대응국" });
                        } else {
                          saveMany({ sub: subVal, dept: "" });
                        }
                      }}
                    >
                      <option value="">선택 안 함 (경찰서 근무)</option>
                      {["지구대", "파출소"].map((t) => {
                        const list = subs.filter((s) => s[1] === t);
                        return list.length ? (
                          <optgroup key={t} label={`${t} ${list.length}곳`}>
                            {list.map(([n]) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </optgroup>
                        ) : null;
                      })}
                    </select>
                  ) : (
                    <input
                      id={id}
                      className="field"
                      value={m.sub}
                      placeholder="예: ○○지구대"
                      onChange={(e) => setM((x) => ({ ...x, sub: e.target.value }))}
                      onBlur={(e) => e.target.value !== meta.sub && saveMany({ sub: e.target.value, dept: "" })}
                    />
                  )
                }
              </Field>
            )}

            {m.sido && deptOpts.length > 0 && (
              <Field label={`소속 부서 (${currentLv || "조직구성도"} 편제)`}>
                {(id) => (
                  <select
                    id={id}
                    className="field"
                    value={m.dept}
                    onChange={(e) => {
                      const val = e.target.value;
                      const opt = deptOpts.find((o) => o.value === val);
                      if (opt && opt.recommendedFnNames.length) {
                        saveMany({ dept: val, fns: opt.recommendedFnNames, fn: opt.recommendedFnNames[0] });
                        toast(`${opt.label} → 담당 기능 ${opt.recommendedFnNames.length}개 자동 선택`);
                      } else {
                        saveMany({ dept: val });
                      }
                    }}
                  >
                    <option value="">선택 안 함</option>
                    {deptGroups.map((g) => (
                      <optgroup key={g} label={g}>
                        {deptOpts
                          .filter((o) => o.group === g)
                          .map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                )}
              </Field>
            )}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="기관명 (보고서 표제 · 자동 완성)">
              {(id) => (
                <input
                  id={id}
                  className="field"
                  value={m.org}
                  placeholder="예: 종로경찰서 생활안전과"
                  onChange={(e) => setM((x) => ({ ...x, org: e.target.value }))}
                  onBlur={(e) => e.target.value !== meta.org && saveMany({ org: e.target.value })}
                />
              )}
            </Field>
            <Field label="작성자·조 (보고서 표기)">
              {(id) => (
                <input
                  id={id}
                  className="field"
                  value={m.who}
                  placeholder="예: 생활안전과 안전담당 / ○팀"
                  onChange={(e) => setM((x) => ({ ...x, who: e.target.value }))}
                  onBlur={(e) => e.target.value !== meta.who && saveMany({ who: e.target.value })}
                />
              )}
            </Field>
          </div>
        </div>

        {/* ③ 담당 기능 (경찰청 직제 관·국 기준) */}
        <div className="border-t border-line pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14px] font-semibold text-ink">
              ③ 담당 기능 · 경찰청 직제 관·국 (자동 선택 · 복수 가능 · {selectedFns.length}개 선택됨)
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => saveMany({ fns: [...SAFETY_FUNCTION_NAMES], fn: SAFETY_FUNCTION_NAMES[0] })}
              >
                전체 선택 (관서 총괄)
              </Button>
              {selectedFns.length > 0 && (
                <Button variant="subtle" size="sm" onClick={() => saveMany({ fns: [], fn: "" })}>
                  선택 해제
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SAFETY_FUNCTION_NAMES.map((name) => (
              <Chip key={name} on={selectedFns.includes(name)} onToggle={() => toggleFn(name)}>
                {name}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            <Link href="/settings" className="text-accent hover:underline">
              해석 기준값·고급 설정 →
            </Link>
            <span className="text-mut">·</span>
            <Link href="/org" className="text-accent hover:underline">
              조직구성도 보기 →
            </Link>
          </div>
          <Button
            onClick={() => {
              onClose();
              toast("담당자·소속 설정이 적용되었습니다");
            }}
          >
            설정 완료 · 접기
          </Button>
        </div>
      </div>
    </section>
  );
}

export function QuickSetupCard() {
  const { meta, current, profiles, profileSummaries, patch, switchProfile, addProfile } = useWorkspace();
  const [toggle, setToggle] = useState<{ profileId: string; open: boolean } | null>(null);
  const [focusAddKey, setFocusAddKey] = useState(0);

  if (!meta || !current) return null;

  const isConfigured = Boolean(meta.sido || meta.org.trim());
  const open = toggle && toggle.profileId === current.id ? toggle.open : !isConfigured;

  if (!open) {
    const selectedFns = normalizeFunctionList(meta.fns, meta.fn);
    const deptShort = shortDeptLabel(meta.dept);
    const place = [orgPath(meta), deptShort].filter(Boolean).join(" › ") || meta.org;
    const summaryMap = new Map(profileSummaries.map((s) => [s.id, s]));

    return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line border-l-4 border-l-accent bg-surface px-4 py-3 shadow-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[12px] font-bold text-accent">
            {current.name.slice(0, 1)}
          </span>
          <select
            aria-label="담당자 전환"
            value={current.id}
            onChange={async (e) => {
              const id = e.target.value;
              if (id !== current.id) {
                await switchProfile(id);
                const nextName = profiles.find((p) => p.id === id)?.name ?? "선택한 담당자";
                toast(`${nextName}(으)로 전환했습니다`);
              }
            }}
            className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-ink focus:border-accent focus:outline-none"
          >
            {profiles.map((p) => {
              const s = summaryMap.get(p.id);
              const suffix = s?.dept ? shortDeptLabel(s.dept) : s?.org;
              return (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {suffix ? ` · ${suffix}` : ""}
                </option>
              );
            })}
          </select>

          <span className="text-[13px] font-medium text-ink">{place}</span>
          {meta.lv && <Pill tone="ok">{meta.lv}</Pill>}
          <div className="flex flex-wrap items-center gap-1">
            {selectedFns.slice(0, 3).map((fn) => (
              <span key={fn} className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                {fn}
              </span>
            ))}
            {selectedFns.length > 3 && (
              <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-mut">+{selectedFns.length - 3}</span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFocusAddKey((k) => k + 1);
              setToggle({ profileId: current.id, open: true });
            }}
          >
            담당자 추가
          </Button>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => setToggle({ profileId: current.id, open: true })}
          >
            소속·담당자 변경 ▾
          </Button>
        </div>
      </div>
    );
  }

  return (
    <QuickSetupForm
      key={`${current.id}:${focusAddKey}`}
      meta={meta}
      current={current}
      profiles={profiles}
      profileSummaries={profileSummaries}
      isConfigured={isConfigured}
      focusAdd={focusAddKey > 0}
      onPatch={patch}
      onSwitch={switchProfile}
      onAdd={addProfile}
      onClose={() => setToggle({ profileId: current.id, open: false })}
    />
  );
}
