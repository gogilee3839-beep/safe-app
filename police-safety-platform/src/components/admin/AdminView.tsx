"use client";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import SIDO from "@/content/data/SIDO.json";
import { ROLE_DESC, ROLE_LABELS, isManager, scopeLabel, unitLabel, type PublicUser, type Role, type Unit } from "@/domain/auth";
import { stationsOf, subUnitsOf } from "@/domain/org";
import { officialSidoName } from "@/domain/org-chart";
import type { Profile } from "@/domain/workspace";
import { useOrgDirectory } from "@/hooks/useOrgDirectory";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/stores/auth";
import { copyText, toast } from "@/stores/toast";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, Card, ConfirmButton, Empty, Field, Pill, Seg, cx } from "@/components/ui";

interface UsersResp {
  users: PublicUser[];
  roles: Role[];
  orphanProfiles: Profile[];
}

interface AuditRow {
  at: string;
  who: string;
  action: string;
  detail: Record<string, unknown>;
}

const ACTION_LABELS: Record<string, string> = {
  setup: "최초 설정",
  login: "로그인",
  login_failed: "로그인 실패",
  locked: "계정 잠김",
  logout: "로그아웃",
  password_changed: "비밀번호 변경",
  user_created: "계정 생성",
  user_updated: "계정 수정",
  submitted: "상급 관서 제출",
};

/** 처음 쓰는 비밀번호: 헷갈리는 글자(0/O, 1/l/I)를 뺀 영문·숫자 10자 */
function tempPassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const all = letters + letters.toUpperCase() + digits;
  const buf = new Uint32Array(10);
  crypto.getRandomValues(buf);
  const chars = [...buf].map((n) => all[n % all.length]);
  chars[0] = letters[buf[0] % letters.length];
  chars[9] = digits[buf[9] % digits.length];
  return chars.join("");
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }) : "—");

/** 시도청 → 경찰서 → 지구대·파출소 선택. 관리자 관할 밖은 고를 수 없게 고정한다 */
function UnitPicker({ value, onChange, actor }: { value: Unit; onChange: (u: Unit) => void; actor: PublicUser }) {
  const dir = useOrgDirectory();
  const lockSido = actor.role === "sido" || actor.role === "station";
  const lockPs = actor.role === "station";
  const stations = stationsOf(dir, value.sido);
  const subs = value.ps ? subUnitsOf(dir, value.sido, value.ps) : [];
  const showStation = !!value.sido && value.sido !== "본청";
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="시·도경찰청">
        {(id) => (
          <select id={id} className="field" value={value.sido} disabled={lockSido} onChange={(e) => onChange({ sido: e.target.value, ps: "", sub: "" })}>
            <option value="">선택</option>
            <option value="본청">경찰청(본청)</option>
            {(SIDO as string[]).map((s) => (
              <option key={s} value={s}>
                {officialSidoName(s)}
              </option>
            ))}
          </select>
        )}
      </Field>
      {showStation && (
        <Field label="경찰서">
          {(id) => (
            <select id={id} className="field" value={value.ps} disabled={lockPs} onChange={(e) => onChange({ ...value, ps: e.target.value, sub: "" })}>
              <option value="">선택 안 함 (시도경찰청 근무)</option>
              {value.ps && !stations.includes(value.ps) && <option value={value.ps}>{value.ps}</option>}
              {stations.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      {showStation && value.ps && (
        <Field label="지구대·파출소">
          {(id) => (
            <select id={id} className="field" value={value.sub} onChange={(e) => onChange({ ...value, sub: e.target.value })}>
              <option value="">선택 안 함 (경찰서 근무)</option>
              {value.sub && !subs.some(([n]) => n === value.sub) && <option value={value.sub}>{value.sub}</option>}
              {subs.map(([n, t]) => (
                <option key={n} value={n}>
                  {n} ({t})
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
    </div>
  );
}

function RoleSelect({ value, roles, onChange }: { value: Role; roles: Role[]; onChange: (r: Role) => void }) {
  return (
    <Field label="역할" hint={ROLE_DESC[value]}>
      {(id) => (
        <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as Role)}>
          {roles.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/** 새 비밀번호를 한 번만 보여 주는 상자 */
function PasswordNotice({ loginId, password, onClose }: { loginId: string; password: string; onClose: () => void }) {
  return (
    <div role="status" className="rounded-lg border border-ok/40 bg-ok-soft px-4 py-3 text-[14px]">
      <p className="font-semibold text-ink">
        아이디 <code className="rounded bg-surface px-1">{loginId}</code> · 처음 비밀번호 <code className="rounded bg-surface px-1">{password}</code>
      </p>
      <p className="mt-1 text-[13px] text-mut">이 화면을 닫으면 다시 볼 수 없습니다. 본인에게 직접 전달하세요. 첫 로그인 때 본인 비밀번호로 바꾸게 됩니다.</p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="ghost" onClick={() => copyText(`아이디: ${loginId}\n처음 비밀번호: ${password}`)}>
          복사
        </Button>
        <Button size="sm" variant="subtle" onClick={onClose}>
          닫기
        </Button>
      </div>
    </div>
  );
}

function defaultUnit(actor: PublicUser): Unit {
  if (actor.role === "station") return { sido: actor.sido, ps: actor.ps, sub: "" };
  if (actor.role === "sido") return { sido: actor.sido, ps: "", sub: "" };
  return { sido: "", ps: "", sub: "" };
}

function CreateUser({ actor, roles, orphans, onCreated }: { actor: PublicUser; roles: Role[]; orphans: Profile[]; onCreated: () => void }) {
  const [loginId, setLoginId] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [unit, setUnit] = useState<Unit>(() => defaultUnit(actor));
  const [profileId, setProfileId] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [issued, setIssued] = useState<{ loginId: string; password: string } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!unit.sido) return setErr("소속 시·도경찰청을 고르세요. 소속이 있어야 상급 관서 제출·취합에 들어갑니다.");
    setBusy(true);
    setErr("");
    const password = tempPassword();
    try {
      const u = await api<PublicUser>("/api/admin/users", { method: "POST", json: { loginId, name, role, password, ...unit, profileId: profileId || undefined } });
      setIssued({ loginId: u.loginId, password });
      setLoginId("");
      setName("");
      setProfileId("");
      toast(`${u.name} 계정을 만들었습니다`);
      onCreated();
    } catch (e2) {
      setErr((e2 as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="계정 만들기" desc="처음 비밀번호는 자동으로 만들어집니다. 개인정보 보호를 위해 이름 칸에는 보직·팀명(예: 생활안전계 안전담당)을 써도 됩니다.">
      {issued && (
        <div className="mb-4">
          <PasswordNotice {...issued} onClose={() => setIssued(null)} />
        </div>
      )}
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="아이디" hint="영문·숫자·. _ - , 3자 이상">
            {(id) => <input id={id} className="field" value={loginId} required autoComplete="off" onChange={(e) => setLoginId(e.target.value)} />}
          </Field>
          <Field label="이름(보직)">
            {(id) => <input id={id} className="field" value={name} required onChange={(e) => setName(e.target.value)} />}
          </Field>
          <RoleSelect value={role} roles={roles} onChange={setRole} />
        </div>
        <UnitPicker value={unit} onChange={setUnit} actor={actor} />
        {orphans.length > 0 && (
          <Field label="기존 작업 공간 연결 (선택)" hint="계정 도입 전에 쓰던 담당자의 입력을 이 계정으로 이어 줍니다. 비워 두면 새 작업 공간을 만듭니다.">
            {(id) => (
              <select id={id} className="field max-w-md" value={profileId} onChange={(e) => setProfileId(e.target.value)}>
                <option value="">새 작업 공간</option>
                {orphans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {err && (
          <p role="alert" className="rounded-lg border border-bad/40 bg-bad-soft px-3 py-2 text-[13px] text-bad">
            {err}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "만드는 중…" : "계정 만들기"}
        </Button>
      </form>
    </Card>
  );
}

function EditUser({ actor, roles, user, onDone }: { actor: PublicUser; roles: Role[]; user: PublicUser; onDone: () => void }) {
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState<Role>(user.role);
  const [unit, setUnit] = useState<Unit>({ sido: user.sido, ps: user.ps, sub: user.sub });
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<string | null>(null);

  const patch = async (body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    try {
      await api(`/api/admin/users/${user.id}`, { method: "PATCH", json: body });
      toast(msg);
      onDone();
      return true;
    } catch (e) {
      toast((e as ApiError).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const changed = name !== user.name || role !== user.role || unit.sido !== user.sido || unit.ps !== user.ps || unit.sub !== user.sub;

  return (
    <div className="space-y-4 bg-surface-2 px-4 py-4">
      {issued && <PasswordNotice loginId={user.loginId} password={issued} onClose={() => setIssued(null)} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="이름(보직)">{(id) => <input id={id} className="field" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <RoleSelect value={role} roles={roles.includes(user.role) ? roles : [user.role, ...roles]} onChange={setRole} />
      </div>
      <UnitPicker value={unit} onChange={setUnit} actor={actor} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || !changed} onClick={() => patch({ name, role, ...unit }, "계정 정보를 바꿨습니다")}>
          변경 저장
        </Button>
        {user.locked && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => patch({ unlock: true }, "잠금을 풀었습니다")}>
            잠금 해제
          </Button>
        )}
        <ConfirmButton
          size="sm"
          confirmLabel="한 번 더 누르면 초기화"
          onConfirm={async () => {
            const pw = tempPassword();
            if (await patch({ resetPassword: pw }, "비밀번호를 초기화했습니다")) setIssued(pw);
          }}
        >
          비밀번호 초기화
        </ConfirmButton>
        {user.disabled ? (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => patch({ disabled: false }, "계정을 다시 쓸 수 있게 했습니다")}>
            사용 재개
          </Button>
        ) : (
          <ConfirmButton size="sm" confirmLabel="한 번 더 누르면 사용 중지" onConfirm={() => patch({ disabled: true }, "계정 사용을 중지했습니다")}>
            사용 중지
          </ConfirmButton>
        )}
      </div>
      <p className="text-[12px] text-mut">
        사용 중지·비밀번호 초기화를 하면 그 계정의 로그인은 바로 끊깁니다. 계정을 지우지 않는 것은 입력과 제출 기록을 남기기 위해서입니다.
        {actor.role === "admin" || actor.role === "hq" ? "" : " 관할 밖으로는 옮길 수 없습니다."}
      </p>
    </div>
  );
}

function StatusPills({ u }: { u: PublicUser }) {
  return (
    <span className="flex flex-wrap gap-1">
      {u.disabled && <Pill tone="bad">사용 중지</Pill>}
      {u.locked && <Pill tone="bad">잠김</Pill>}
      {u.mustChangePw && !u.disabled && <Pill tone="warn">첫 로그인 전</Pill>}
      {!u.disabled && !u.locked && !u.mustChangePw && <Pill tone="ok">사용 중</Pill>}
    </span>
  );
}

function Users({ actor }: { actor: PublicUser }) {
  const [data, setData] = useState<UsersResp | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "">("");

  const load = useCallback(() => {
    api<UsersResp>("/api/admin/users")
      .then(setData)
      .catch((e) => toast((e as ApiError).message));
  }, []);
  useEffect(load, [load]);

  const list = useMemo(() => {
    if (!data) return [];
    const k = q.trim().toLowerCase();
    return data.users
      .filter((u) => !roleFilter || u.role === roleFilter)
      .filter((u) => !k || [u.name, u.loginId, u.sido, u.ps, u.sub].some((s) => s.toLowerCase().includes(k)))
      .sort((a, b) => Number(b.id === actor.id) - Number(a.id === actor.id) || `${a.sido}${a.ps}${a.sub}`.localeCompare(`${b.sido}${b.ps}${b.sub}`, "ko") || a.name.localeCompare(b.name, "ko"));
  }, [data, q, roleFilter, actor.id]);

  if (!data) return <Card>계정 목록을 불러오는 중…</Card>;

  return (
    <div className="space-y-6">
      <CreateUser actor={actor} roles={data.roles} orphans={data.orphanProfiles} onCreated={load} />
      <Card title={`관할 계정 ${data.users.length}개`} desc={`관할 범위: ${scopeLabel(actor)}. 본인 계정은 ‘내 계정’에서 관리합니다.`}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input className="field max-w-xs" placeholder="이름·아이디·소속 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="계정 검색" />
          <select className="field max-w-[180px]" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as Role | "")} aria-label="역할로 거르기">
            <option value="">모든 역할</option>
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        {list.length === 0 ? (
          <Empty>조건에 맞는 계정이 없습니다.</Empty>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
            {list.map((u) => {
              const self = u.id === actor.id;
              const isOpen = open === u.id;
              return (
                <li key={u.id}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-medium">
                        {u.name} <span className="text-[12px] font-normal text-mut">{u.loginId}</span> {self && <Pill tone="ok">나</Pill>}
                      </p>
                      <p className="text-[12px] text-mut">
                        {ROLE_LABELS[u.role]} · {unitLabel(u)} · 최근 로그인 {fmt(u.lastLoginAt)}
                      </p>
                    </div>
                    <StatusPills u={u} />
                    {!self && (
                      <Button size="sm" variant={isOpen ? "subtle" : "ghost"} onClick={() => setOpen(isOpen ? null : u.id)}>
                        {isOpen ? "닫기" : "관리"}
                      </Button>
                    )}
                  </div>
                  {isOpen && (
                    <EditUser
                      key={`${u.id}-${u.role}-${u.sido}-${u.ps}-${u.sub}-${u.name}`}
                      actor={actor}
                      roles={data.roles}
                      user={u}
                      onDone={load}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function detailText(d: Record<string, unknown>): string {
  return Object.entries(d)
    .filter(([, v]) => v !== undefined && v !== "" && v !== false)
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ");
}

function Audit() {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  useEffect(() => {
    api<AuditRow[]>("/api/admin/audit")
      .then(setRows)
      .catch((e) => toast((e as ApiError).message));
  }, []);
  if (!rows) return <Card>감사 로그를 불러오는 중…</Card>;
  return (
    <Card title="감사 로그 (최근 200건)" desc="로그인·계정 변경·제출 기록입니다. 비밀번호는 기록하지 않습니다.">
      {rows.length === 0 ? (
        <Empty>기록이 없습니다.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line text-left text-mut">
                <th className="py-2 pr-3 font-medium">시각</th>
                <th className="py-2 pr-3 font-medium">계정</th>
                <th className="py-2 pr-3 font-medium">내용</th>
                <th className="py-2 font-medium">세부</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-line/60 align-top">
                  <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums">{fmt(r.at)}</td>
                  <td className="py-1.5 pr-3">{r.who}</td>
                  <td className={cx("whitespace-nowrap py-1.5 pr-3", (r.action === "login_failed" || r.action === "locked") && "text-bad")}>{ACTION_LABELS[r.action] ?? r.action}</td>
                  <td className="py-1.5 text-mut">{detailText(r.detail)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function AdminView() {
  const { user, authEnabled, checked } = useAuth();
  const [tab, setTab] = useState(0);
  if (!checked) return null;
  if (!authEnabled) return <Card>로그인 모드(DB 저장소)에서만 계정을 관리할 수 있습니다.</Card>;
  if (!user || !isManager(user.role)) return <Card>계정 관리 권한이 없습니다. 관서 관리자에게 문의하세요.</Card>;
  const canAudit = user.role === "admin" || user.role === "hq";
  return (
    <>
      <PageHeader eyebrow="관리" title="계정 관리" lead={`${ROLE_LABELS[user.role]} · 관할 ${scopeLabel(user)}. 관할 안의 계정만 만들고 바꿀 수 있습니다.`} />
      {canAudit && (
        <div className="mb-4">
          <Seg
            ariaLabel="계정 관리 보기"
            value={tab}
            onChange={setTab}
            options={[
              { label: "계정", value: 0 },
              { label: "감사 로그", value: 1 },
            ]}
          />
        </div>
      )}
      {tab === 1 && canAudit ? <Audit /> : <Users actor={user} />}
    </>
  );
}
