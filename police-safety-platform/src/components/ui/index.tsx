"use client";
import { useId, useState, type ReactNode } from "react";
import type { Tone } from "@/domain/chapters/types";
import { copyText } from "@/stores/toast";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

const toneText: Record<string, string> = { ok: "text-ok", warn: "text-warn", bad: "text-bad", mut: "text-mut", "": "text-mut" };
const toneBg: Record<string, string> = { ok: "bg-ok-soft", warn: "bg-warn-soft", bad: "bg-bad-soft", mut: "bg-surface-2", "": "bg-surface-2" };
const toneBar: Record<string, string> = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", mut: "bg-line", accent: "bg-accent", "": "bg-line" };

export function Card({ title, desc, children, className, actions, id }: { title?: ReactNode; desc?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode; id?: string }) {
  return (
    <section id={id} className={cx("rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,34,56,.04)]", className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          {title && <h3 className="text-[16px] font-semibold text-ink">{title}</h3>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {desc && <p className="mb-4 text-[14px] text-mut">{desc}</p>}
      {children}
    </section>
  );
}

export function Pill({ tone = "mut", children }: { tone?: Tone | ""; children: ReactNode }) {
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold", toneBg[tone], toneText[tone])}>{children}</span>;
}

export function Stat({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: Tone }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <div className="text-[12px] font-medium text-mut">{label}</div>
      <div className={cx("mt-0.5 truncate text-[22px] font-bold tabular-nums", tone ? toneText[tone] : "text-ink")}>{value}</div>
      {sub && <div className="truncate text-[12px] text-mut">{sub}</div>}
    </div>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
}

export function Button({
  children,
  onClick,
  variant = "primary",
  size = "md",
  type = "button",
  disabled,
  title,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "danger" | "subtle";
  size?: "sm" | "md";
  type?: "button" | "submit";
  disabled?: boolean;
  title?: string;
  ariaLabel?: string;
}) {
  const v = {
    primary: "bg-accent text-accent-ink hover:brightness-110",
    ghost: "border border-line bg-surface text-ink hover:border-accent hover:text-accent",
    danger: "border border-line bg-surface text-bad hover:border-bad hover:bg-bad-soft",
    subtle: "text-mut hover:bg-surface-2 hover:text-ink",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      className={cx("inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition disabled:opacity-50", size === "sm" ? "px-2.5 py-1 text-[13px]" : "px-3.5 py-2 text-[14px]", v)}
    >
      {children}
    </button>
  );
}

export function CopyButton({ text, label = "복사", variant = "primary" }: { text: string | (() => string | Promise<string>); label?: string; variant?: "primary" | "ghost" }) {
  return (
    <Button variant={variant} onClick={async () => copyText(typeof text === "function" ? await text() : text)}>
      {label}
    </Button>
  );
}

/** 두 번 눌러야 실행되는 위험 버튼 */
export function ConfirmButton({ children, confirmLabel = "한 번 더 누르면 실행", onConfirm, size }: { children: ReactNode; confirmLabel?: string; onConfirm: () => void; size?: "sm" | "md" }) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      variant="danger"
      size={size}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
        }
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  );
}

/** 단일 선택 버튼 묶음. 같은 값을 다시 누르면 unset으로 돌아간다. */
export function Seg<T extends number>({
  value,
  options,
  onChange,
  unset,
  ariaLabel,
  size = "md",
}: {
  value: T;
  options: { label: ReactNode; value: T; title?: string }[];
  onChange: (v: T) => void;
  unset?: T;
  ariaLabel?: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-surface-2 p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            title={o.title}
            aria-pressed={on}
            onClick={() => onChange(on && unset !== undefined ? unset : o.value)}
            className={cx(
              "rounded-md font-medium transition",
              size === "sm" ? "min-h-9 min-w-9 px-2.5 py-1.5 text-[13px]" : "min-h-10 min-w-10 px-3.5 py-2 text-[14px]",
              on ? "bg-accent text-accent-ink shadow-xs" : "text-ink hover:bg-accent-soft",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 1~5 점수 선택 */
export function Score5({ value, onChange, ariaLabel }: { value: number; onChange: (v: number) => void; ariaLabel?: string }) {
  return <Seg size="sm" ariaLabel={ariaLabel} value={value} unset={0} onChange={onChange} options={[1, 2, 3, 4, 5].map((v) => ({ label: v, value: v }))} />;
}

/** 켜고 끄는 칩 */
export function Chip({ on, onToggle, children }: { on: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cx(
        "inline-flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-[14px] transition",
        on ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface text-ink hover:border-accent",
      )}
    >
      <span className={cx("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border text-[11px]", on ? "border-accent bg-accent text-accent-ink" : "border-line")}>{on ? "✓" : ""}</span>
      <span>{children}</span>
    </button>
  );
}

/** 해석 블록 */
export function Note({ tone, title, children }: { tone?: Tone; title?: ReactNode; children?: ReactNode }) {
  const border = { ok: "border-l-ok", warn: "border-l-warn", bad: "border-l-bad", mut: "border-l-line" }[tone ?? "mut"];
  return (
    <div className={cx("rounded-lg border border-line border-l-4 bg-surface-2 px-4 py-3 text-[14px]", border)}>
      {title && <p className="font-semibold text-ink">{title}</p>}
      {children && <div className="mt-1 space-y-1.5 text-mut">{children}</div>}
    </div>
  );
}

export function Bar({ pct, tone = "accent" }: { pct: number; tone?: Tone | "accent" | "" }) {
  return (
    <span className="block h-2 w-full overflow-hidden rounded-full bg-surface-2 ring-1 ring-line ring-inset">
      <i className={cx("block h-full rounded-full transition-[width]", toneBar[tone])} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </span>
  );
}

export function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-mut">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1 text-[12px] text-mut">{hint}</p>}
    </div>
  );
}

export function Accordion({ title, aside, children, defaultOpen }: { title: ReactNode; aside?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[14px] font-semibold">
        <span className="flex items-center gap-2">
          <span className="text-mut transition group-open:rotate-90">›</span>
          {title}
        </span>
        {aside && <span className="text-[13px] font-medium text-mut">{aside}</span>}
      </summary>
      <div className="border-t border-line px-4 py-3">{children}</div>
    </details>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line bg-surface-2 px-4 py-8 text-center text-[14px] text-mut">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function SourceNote({ children }: { children: ReactNode }) {
  return <p className="border-t border-line pt-3 text-[12px] text-mut">{children}</p>;
}

/** 진행률 링 */
export function Ring({ value, size = 44 }: { value: number; size?: number }) {
  const r = size / 2 - 4,
    c = 2 * Math.PI * r,
    p = Math.max(0, Math.min(1, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`진행률 ${Math.round(p * 100)}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.27} fontWeight="700" fill="var(--ink)">
        {Math.round(p * 100)}
      </text>
    </svg>
  );
}

export function ProgressDot({ value }: { value: number }) {
  return <span aria-hidden className={cx("inline-block h-2 w-2 shrink-0 rounded-full", value >= 0.999 ? "bg-ok" : value > 0 ? "bg-warn" : "bg-sidebar-mut/50")} />;
}

/** 안전 신호등 일관 원형 상태 도트 (OS 이모지 편차 방지) */
export function SignalDot({ st, size = "sm" }: { st: 0 | 1 | 2; size?: "sm" | "md" }) {
  const color = st === 2 ? "bg-bad ring-2 ring-bad/25" : st === 1 ? "bg-warn" : "bg-ok";
  const sz = size === "md" ? "h-3 w-3" : "h-2.5 w-2.5";
  return <span aria-hidden className={cx("inline-block shrink-0 rounded-full", sz, color)} />;
}

/** 결과 텍스트 미리보기 */
export function Output({ text }: { text: string }) {
  return <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-surface-2 p-3 font-sans text-[13px] text-ink">{text || "아직 결과가 없습니다."}</pre>;
}
