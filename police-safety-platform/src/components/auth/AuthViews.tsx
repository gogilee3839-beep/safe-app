"use client";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ROLE_LABELS, scopeLabel, unitLabel } from "@/domain/auth";
import { hardNavigate } from "@/lib/nav";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/stores/auth";
import { toast } from "@/stores/toast";
import { Button, Card, Field, Pill } from "@/components/ui";

function Brand({ sub }: { sub: string }) {
  return (
    <div className="mb-6 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-accent text-accent-ink">
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </div>
      <h1 className="text-[20px] font-bold">경찰 안전문화 학습·진단 플랫폼</h1>
      <p className="mt-1 text-[14px] text-mut">{sub}</p>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  if (!msg) return null;
  return (
    <p role="alert" className="rounded-lg border border-bad/40 bg-bad-soft px-3 py-2 text-[13px] text-bad">
      {msg}
    </p>
  );
}

function Input({ label, type = "text", value, onChange, autoComplete, hint, autoFocus }: { label: string; type?: string; value: string; onChange: (v: string) => void; autoComplete?: string; hint?: ReactNode; autoFocus?: boolean }) {
  return (
    <Field label={label} hint={hint}>
      {(id) => <input id={id} type={type} className="field" value={value} autoComplete={autoComplete} autoFocus={autoFocus} required onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

/** 로그인 후 돌아갈 곳 (같은 사이트 안 경로만) */
function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") && v !== "/login" ? v : "/";
}

export function LoginView() {
  const sp = useSearchParams();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const needsSetup = useAuth((s) => s.needsSetup);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ user: { mustChangePw: boolean } }>("/api/auth/login", { method: "POST", json: { loginId, password } });
      hardNavigate(r.user.mustChangePw ? "/account?first=1" : safeNext(sp.get("next")));
    } catch (e2) {
      setErr((e2 as ApiError).message);
      setBusy(false);
    }
  };

  return (
    <>
      <Brand sub="아이디와 비밀번호로 로그인하세요." />
      <Card>
        <form className="space-y-4" onSubmit={submit}>
          <Input label="아이디" value={loginId} onChange={setLoginId} autoComplete="username" autoFocus />
          <Input label="비밀번호" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
          <ErrorBox msg={err} />
          <Button type="submit" disabled={busy}>
            {busy ? "확인 중…" : "로그인"}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-[13px] text-mut">
        {needsSetup ? (
          <Link href="/setup" className="text-accent underline">
            처음 설치했다면 관리자 계정을 만드세요
          </Link>
        ) : (
          "계정이 없거나 비밀번호를 잊었다면 소속 관리자에게 요청하세요."
        )}
      </p>
    </>
  );
}

export function SetupView() {
  const [name, setName] = useState("시스템 관리자");
  const [loginId, setLoginId] = useState("admin");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== password2) return setErr("비밀번호 확인이 맞지 않습니다.");
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/setup", { method: "POST", json: { name, loginId, password } });
      hardNavigate("/admin");
    } catch (e2) {
      const ae = e2 as ApiError;
      if (ae.code === "already_setup") hardNavigate("/login");
      setErr(ae.message);
      setBusy(false);
    }
  };

  return (
    <>
      <Brand sub="처음 한 번: 시스템 관리자 계정을 만듭니다." />
      <Card>
        <form className="space-y-4" onSubmit={submit}>
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-[13px]">
            이 계정으로 다른 직원의 계정을 만들어 줍니다. 지금까지 쓰던 첫 담당자의 입력은 이 계정의 작업 공간으로 이어집니다.
          </p>
          <Input label="이름(직위)" value={name} onChange={setName} />
          <Input label="아이디" value={loginId} onChange={setLoginId} autoComplete="username" hint="영문·숫자·. _ - , 3자 이상" />
          <Input label="비밀번호" type="password" value={password} onChange={setPassword} autoComplete="new-password" hint="8자 이상, 영문과 숫자를 함께" />
          <Input label="비밀번호 확인" type="password" value={password2} onChange={setPassword2} autoComplete="new-password" />
          <ErrorBox msg={err} />
          <Button type="submit" disabled={busy}>
            {busy ? "만드는 중…" : "관리자 계정 만들기"}
          </Button>
        </form>
      </Card>
    </>
  );
}

export function AccountView() {
  const sp = useSearchParams();
  const { user, logout } = useAuth();
  const first = sp.get("first") === "1" || !!user?.mustChangePw;
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return <Card>로그인 모드가 아닙니다. 이 화면은 DB 모드에서 로그인했을 때 씁니다.</Card>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== next2) return setErr("새 비밀번호 확인이 맞지 않습니다.");
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/password", { method: "POST", json: { current, next } });
      toast("비밀번호를 바꿨습니다. 다른 기기의 로그인은 끊었습니다.");
      if (first) hardNavigate("/");
      else {
        setCurrent("");
        setNext("");
        setNext2("");
        setBusy(false);
      }
    } catch (e2) {
      setErr((e2 as ApiError).message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {first && <Brand sub="처음 받은 비밀번호를 내 비밀번호로 바꾸세요." />}
      {!first && (
        <Card title="내 계정">
          <dl className="grid grid-cols-[90px_1fr] gap-y-2 text-[14px]">
            <dt className="text-mut">이름</dt>
            <dd>{user.name}</dd>
            <dt className="text-mut">아이디</dt>
            <dd>{user.loginId}</dd>
            <dt className="text-mut">역할</dt>
            <dd>
              <Pill tone="ok">{ROLE_LABELS[user.role]}</Pill> <span className="text-mut">· {scopeLabel(user)}</span>
            </dd>
            <dt className="text-mut">소속</dt>
            <dd>{unitLabel(user)}</dd>
          </dl>
          <p className="mt-3 text-[12px] text-mut">소속과 역할은 관리자가 정합니다. 상급 관서 제출은 이 소속으로 들어갑니다.</p>
        </Card>
      )}
      <Card title="비밀번호 바꾸기">
        <form className="space-y-4" onSubmit={submit}>
          <Input label={first ? "처음 받은 비밀번호" : "현재 비밀번호"} type="password" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus={first} />
          <Input label="새 비밀번호" type="password" value={next} onChange={setNext} autoComplete="new-password" hint="8자 이상, 영문과 숫자를 함께" />
          <Input label="새 비밀번호 확인" type="password" value={next2} onChange={setNext2} autoComplete="new-password" />
          <ErrorBox msg={err} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "바꾸는 중…" : "비밀번호 바꾸기"}
            </Button>
            <Button variant="ghost" onClick={logout}>
              로그아웃
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
