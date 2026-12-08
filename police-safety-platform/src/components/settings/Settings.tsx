"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import SIDO from "@/content/data/SIDO.json";
import LVROLE from "@/content/data/LVROLE.json";
import { FUNCTION_BASIS_NOTE, PROFILE_ROLE_PRESETS, SAFETY_FUNCTION_NAMES, normalizeFunctionList, rolePresetFnNames, type ProfileRolePreset } from "@/content/functions";
import { CFG_LABELS, DEFAULT_CFG, type CfgKey } from "@/domain/config";
import { deriveLevel, stationsOf, subUnitsOf } from "@/domain/org";
import { buildSuggestedOrgName, deptOptionsFor, officialSidoName, shortDeptLabel } from "@/domain/org-chart";
import type { OrgMeta } from "@/domain/workspace";
import { useOrgDirectory } from "@/hooks/useOrgDirectory";
import { ROLE_LABELS, isManager, unitLabel } from "@/domain/auth";
import { useAuth } from "@/stores/auth";
import { useWorkspace } from "@/stores/workspace";
import { toast } from "@/stores/toast";
import { PageHeader } from "@/components/layout/PageHeader";
import { OrgDirectoryCard } from "@/components/org/OrgDirectoryCard";
import { Button, Card, Chip, ConfirmButton, Field, Pill } from "@/components/ui";

function Profiles() {
  const { profiles, profileSummaries, current, meta, addProfile, renameProfile, deleteProfile, switchProfile } = useWorkspace();
  const [name, setName] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<ProfileRolePreset | null>(null);
  const [inheritOrg, setInheritOrg] = useState(() => Boolean(meta?.sido || meta?.org));
  const [edit, setEdit] = useState<{ id: string; name: string } | null>(null);
  const summaryMap = new Map(profileSummaries.map((s) => [s.id, s]));
  const run = async (fn: () => Promise<void>, msg: string) => {
    try {
      await fn();
      toast(msg);
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <Card title="담당자" desc="담당자마다 입력이 따로 저장됩니다. 개인정보 보호를 위해 실명 대신 보직·팀명(예: 생활안전과 안전담당)으로 관리하세요.">
      <ul className="divide-y divide-line rounded-lg border border-line">
        {profiles.map((p) => {
          const s = summaryMap.get(p.id);
          const subText = s
            ? [s.org || shortDeptLabel(s.dept) || "소속 미설정", `진행 ${s.avgProgress}%`, s.urgentCount ? `🔴 긴급 ${s.urgentCount}` : ""].filter(Boolean).join(" · ")
            : "";
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              {edit?.id === p.id ? (
                <form
                  className="flex flex-1 gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(() => renameProfile(p.id, edit.name), "이름을 바꿨습니다").then(() => setEdit(null));
                  }}
                >
                  <input className="field" value={edit.name} onChange={(e) => setEdit({ id: p.id, name: e.target.value })} aria-label="담당자 이름" autoFocus />
                  <Button type="submit" size="sm">
                    저장
                  </Button>
                  <Button variant="subtle" size="sm" onClick={() => setEdit(null)}>
                    취소
                  </Button>
                </form>
              ) : (
                <>
                  <span className="flex-1 text-[14px] font-medium">
                    {p.name} {p.id === current?.id && <Pill tone="ok">사용 중</Pill>}
                    {subText && <span className="ml-2 text-[12px] font-normal text-mut">{subText}</span>}
                  </span>
                  {p.id !== current?.id && (
                    <Button variant="ghost" size="sm" onClick={() => run(() => switchProfile(p.id), `${p.name}(으)로 바꿨습니다`)}>
                      전환
                    </Button>
                  )}
                  <Button variant="subtle" size="sm" onClick={() => setEdit({ id: p.id, name: p.name })}>
                    이름 바꾸기
                  </Button>
                  {profiles.length > 1 && (
                    <ConfirmButton size="sm" confirmLabel="한 번 더 누르면 삭제" onConfirm={() => run(() => deleteProfile(p.id), "담당자를 삭제했습니다")}>
                      삭제
                    </ConfirmButton>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] font-medium text-mut">보직 프리셋</span>
        {PROFILE_ROLE_PRESETS.map((pr) => (
          <button
            key={pr.id}
            type="button"
            onClick={() => {
              setSelectedPreset(pr);
              setName(pr.label);
            }}
            className="rounded-md border border-line bg-surface-2 px-2 py-1 text-[12px] text-ink transition hover:border-accent hover:text-accent"
          >
            + {pr.label}
          </button>
        ))}
      </div>

      <form
        className="mt-3 flex flex-wrap items-center gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          const clean = name.trim();
          if (!clean) return toast("담당자 보직·이름을 입력하세요");
          const fns = selectedPreset && selectedPreset.label === clean ? rolePresetFnNames(selectedPreset) : undefined;
          run(() => addProfile(clean, { inheritFromCurrent: inheritOrg, fns }), "새 담당자를 추가하고 전환했습니다").then(() => {
            setName("");
            setSelectedPreset(null);
          });
        }}
      >
        <input className="field max-w-xs" placeholder="새 담당자 보직·팀명" value={name} onChange={(e) => setName(e.target.value)} aria-label="새 담당자 이름" />
        <label className="flex cursor-pointer items-center gap-1.5 text-[13px] text-ink">
          <input type="checkbox" checked={inheritOrg} onChange={(e) => setInheritOrg(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
          <span>현재 관서 소속·기준값 복사</span>
        </label>
        <Button type="submit" variant="ghost">
          추가
        </Button>
      </form>
      <p className="mt-2 text-[12px] text-mut">삭제하면 그 담당자의 모든 입력이 함께 지워지며 되돌릴 수 없습니다.</p>
    </Card>
  );
}

function OrgInfo() {
  const meta = useWorkspace((s) => s.meta)!;
  const patch = useWorkspace((s) => s.patch);
  const current = useWorkspace((s) => s.current);
  const [m, setM] = useState<OrgMeta>(meta);
  useEffect(() => setM(meta), [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const dir = useOrgDirectory();
  const [manualPs, setManualPs] = useState(false);
  /** 로그인 모드에서는 소속을 계정이 정한다 (관리자만 바꿈) */
  const unitLocked = useAuth((s) => !!s.user?.sido);

  /** 여러 칸을 한 번에 저장 (상위 소속이 바뀌면 하위 소속은 비우고, 기관명은 미수정 상태일 때 자동 완성) */
  const saveMany = (p: Partial<Omit<OrgMeta, "lv">>) => {
    const prevSuggested = buildSuggestedOrgName(m);
    const nextRaw = { ...m, ...p, lv: "" };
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
    patch({ meta: metaPatch }).catch(() => toast("저장하지 못했습니다"));
  };
  const save = (k: Exclude<keyof OrgMeta, "lv" | "fns">, v: string) => saveMany({ [k]: v });

  const stations = stationsOf(dir, m.sido);
  const psInList = stations.includes(m.ps);
  const psManual = manualPs || (!!m.ps && !!dir && !psInList);
  const subs = psInList ? subUnitsOf(dir, m.sido, m.ps) : [];
  const showStation = !!m.sido && m.sido !== "본청";
  const currentLv = deriveLevel(m);
  const deptOpts = deptOptionsFor(m.sido, currentLv);
  const deptGroups = [...new Set(deptOpts.map((o) => o.group))];
  const selectedFns = normalizeFunctionList(m.fns, m.fn);

  const toggleFn = (name: string) => {
    const next = selectedFns.includes(name) ? selectedFns.filter((x) => x !== name) : [...selectedFns, name];
    saveMany({ fns: next, fn: next[0] ?? "" });
  };

  const text = (k: Exclude<keyof OrgMeta, "lv" | "fns">, label: string, ph?: string, hint?: string, type = "text") => (
    <Field label={label} hint={hint}>
      {(id) => <input id={id} type={type} className="field" value={m[k]} placeholder={ph} onChange={(e) => setM((x) => ({ ...x, [k]: e.target.value }))} onBlur={(e) => e.target.value !== meta[k] && save(k, e.target.value)} />}
    </Field>
  );
  const select = (k: Exclude<keyof OrgMeta, "lv" | "fns">, label: string, opts: [string, string][], hint?: string, onChange?: (v: string) => void) => (
    <Field label={label} hint={hint}>
      {(id) => (
        <select id={id} className="field" value={m[k]} disabled={unitLocked && k === "sido"} onChange={(e) => (onChange ? onChange(e.target.value) : save(k, e.target.value))}>
          <option value="">선택</option>
          {opts.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
  const role = (LVROLE as Record<string, string>)[m.lv];
  return (
    <Card
      title="기관 정보"
      desc="결과 문서 머리말과 대시보드에 쓰입니다. 칸을 벗어나면 자동 저장됩니다."
      actions={
        <Link href="/org" className="text-[13px] font-semibold text-accent hover:underline">
          조직구성도 보기 →
        </Link>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {text("org", "기관명", "예: ○○경찰서 생활안전과")}
        {text("who", "작성자·조")}
        {text("date", "작성일", undefined, undefined, "date")}
      </div>

      <div className="mt-5 rounded-lg border border-line p-4">
        <p className="mb-3 text-[14px] font-semibold">1. 소속 관서 · 부서 (단계별 자동 맞춤)</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {select(
            "sido",
            "시·도경찰청 (본청)",
            [["본청", "경찰청(본청)"], ...(SIDO as string[]).map((x): [string, string] => [x, officialSidoName(x)])],
            undefined,
            (v) => {
              setManualPs(false);
              saveMany({ sido: v, ps: "", sub: "", dept: "" });
            },
          )}

          {showStation && (
            <Field label="경찰서" hint={stations.length ? `${stations.length}곳` : dir ? undefined : "목록 불러오는 중…"}>
              {(id) =>
                psManual ? (
                  <div className="flex gap-1.5">
                    <input
                      id={id}
                      className="field"
                      disabled={unitLocked}
                      value={m.ps}
                      placeholder="경찰서 이름 직접 입력"
                      onChange={(e) => setM((x) => ({ ...x, ps: e.target.value }))}
                      onBlur={(e) => e.target.value !== meta.ps && saveMany({ ps: e.target.value, sub: "", dept: "" })}
                    />
                    <Button
                      variant="subtle"
                      size="sm"
                      title="목록에서 고르기"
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
                    disabled={unitLocked}
                    value={psInList ? m.ps : ""}
                    onChange={(e) => {
                      if (e.target.value === "__manual") {
                        setManualPs(true);
                        saveMany({ ps: "", sub: "", dept: "" });
                      } else saveMany({ ps: e.target.value, sub: "", dept: "" });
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
            <Field label="지구대·파출소" hint={subs.length ? `관할 ${subs.length}곳` : psManual ? "직접 입력한 경찰서는 지구대·파출소도 직접 적으세요" : undefined}>
              {(id) =>
                psInList ? (
                  <select
                    id={id}
                    className="field"
                    disabled={unitLocked}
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
                    disabled={unitLocked}
                    value={m.sub}
                    placeholder="예: ○○지구대 (경찰서 근무면 비워 두기)"
                    onChange={(e) => setM((x) => ({ ...x, sub: e.target.value }))}
                    onBlur={(e) => e.target.value !== meta.sub && saveMany({ sub: e.target.value, dept: "" })}
                  />
                )
              }
            </Field>
          )}

          {m.sido && deptOpts.length > 0 && (
            <Field
              label={`소속 부서 (${currentLv || "조직구성도"} 편제)`}
              hint="선택하면 겹치는 안전 기능들이 아래에 자동 체크됩니다"
            >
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
                      toast(`${opt.label} → 담당 기능 ${opt.recommendedFnNames.length}개가 자동 선택되었습니다`);
                    } else {
                      save("dept", val);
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

        <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-mut">우리 관서 단계</span>
          {m.lv ? <Pill tone="ok">{m.lv}</Pill> : <Pill>소속을 고르면 자동으로 정해집니다</Pill>}
          {role && <span className="text-mut">— {role}</span>}
        </div>
        {unitLocked && <p className="mt-2 text-[12px] text-mut">소속 관서(시도청·경찰서·지구대)는 계정에 고정되어 있습니다. 바꾸려면 관리자에게 요청하세요. 부서와 담당 기능은 직접 고를 수 있습니다.</p>}
        {dir && <p className="mt-2 text-[12px] text-mut">목록 기준: {dir.src.join(", ")} (기준일 {dir.date}). 신설·통폐합된 관서는 ‘직접 입력’을 쓰세요.</p>}
      </div>

      <div className="mt-5 rounded-lg border border-line p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[14px] font-semibold">
              2. 담당 기능 · 경찰청 직제 관·국 기준 (복수 선택 · {selectedFns.length}개 선택됨)
            </p>
            <p className="text-[12px] text-mut">
              통합과·겸임·관서 안전 총괄 등 맡는 관·국 기능이 여러 개면 모두 고르세요. 현장 위험 빠른 점검과 대시보드 핵심 장 필터에 바로 반영됩니다.
            </p>
          </div>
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
        <div className="mt-3 flex flex-wrap gap-2">
          {SAFETY_FUNCTION_NAMES.map((name) => (
            <Chip key={name} on={selectedFns.includes(name)} onToggle={() => toggleFn(name)}>
              {name}
            </Chip>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-mut">{FUNCTION_BASIS_NOTE}</p>
      </div>
    </Card>
  );
}

function Criteria() {
  const { cfg, cfgOverrides, patch } = useWorkspace();
  const keys = Object.keys(CFG_LABELS) as CfgKey[];
  const byCh = new Map<number, CfgKey[]>();
  keys.forEach((k) => {
    const c = CFG_LABELS[k]!.ch;
    byCh.set(c, [...(byCh.get(c) ?? []), k]);
  });
  const changed = Object.keys(cfgOverrides).length;
  return (
    <Card
      title="해석 기준값"
      desc="참고 문헌에 고정 숫자가 없어 관서·부서 실정에 맞게 조정하는 기준 초안입니다. 바꾸면 모든 장의 해석·등급에 바로 반영됩니다."
      actions={
        changed ? (
          <ConfirmButton size="sm" confirmLabel="한 번 더 누르면 초기화" onConfirm={() => patch({ resetCfg: true }).then(() => toast("기본값으로 되돌렸습니다"))}>
            기본값으로 ({changed}개 변경됨)
          </ConfirmButton>
        ) : null
      }
    >
      <div className="grid gap-5 md:grid-cols-2">
        {[...byCh.entries()].map(([ch, ks]) => (
          <div key={ch} className="rounded-lg border border-line p-3">
            <p className="mb-2 text-[13px] font-semibold text-accent">{ch}장</p>
            <div className="space-y-2">
              {ks.map((k) => {
                const L = CFG_LABELS[k]!;
                const isChanged = k in cfgOverrides;
                return (
                  <label key={k} className="flex items-center justify-between gap-3 text-[14px]">
                    <span>
                      {L.label}
                      {isChanged && <span className="ml-1 text-[12px] text-warn">(기본 {DEFAULT_CFG[k]})</span>}
                    </span>
                    <span className="flex items-center gap-1">
                      <input
                        type="number"
                        className="field w-20 text-right"
                        defaultValue={cfg[k]}
                        key={`${k}-${cfg[k]}`}
                        step="any"
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v !== cfg[k]) patch({ cfg: { [k]: v } }).then(() => toast("기준값을 바꿨습니다"));
                        }}
                      />
                      <span className="w-4 text-[12px] text-mut">{L.unit}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** 로그인 모드: 담당자 = 계정이므로 담당자 관리 대신 계정 안내를 보여 준다 */
function AccountNotice() {
  const user = useAuth((s) => s.user)!;
  return (
    <Card title="내 계정" desc="로그인 모드에서는 계정마다 작업 공간이 하나씩 있습니다. 소속(시도청·경찰서·지구대)은 계정에 고정되어 상급 관서 제출에 쓰입니다.">
      <div className="flex flex-wrap items-center gap-2 text-[14px]">
        <span className="font-medium">{user.name}</span>
        <Pill tone="ok">{ROLE_LABELS[user.role]}</Pill>
        <span className="text-mut">{unitLabel(user)}</span>
        <Link href="/account" className="ml-auto text-[13px] font-semibold text-accent hover:underline">
          내 계정·비밀번호 →
        </Link>
        {isManager(user.role) && (
          <Link href="/admin" className="text-[13px] font-semibold text-accent hover:underline">
            계정 관리 →
          </Link>
        )}
      </div>
    </Card>
  );
}

export function Settings() {
  const ready = useWorkspace((s) => !!s.meta);
  const authUser = useAuth((s) => s.user);
  if (!ready) return null;
  return (
    <>
      <PageHeader
        eyebrow="설정"
        title={authUser ? "기관 정보·기준값" : "담당자·기관 정보·기준값"}
        lead={authUser ? "여기서 바꾼 내용은 내 계정의 작업 공간에 저장됩니다." : "여기서 바꾼 내용은 현재 담당자의 작업 공간에 저장됩니다."}
      />
      <div className="space-y-6">
        {authUser ? <AccountNotice /> : <Profiles />}
        <OrgInfo />
        <Criteria />
        {(!authUser || authUser.role === "admin") && <OrgDirectoryCard />}
      </div>
    </>
  );
}
