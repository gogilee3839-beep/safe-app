"use client";
import type { ReactNode } from "react";
import type { Tone } from "@/domain/chapters/types";
import { Button, Field, Pill, Stat, StatGrid, cx } from "@/components/ui";

/** 배열의 i번째만 바꾼 새 배열 */
export const set = <T,>(a: T[], i: number, v: T) => a.map((x, k) => (k === i ? v : x));
export const del = <T,>(a: T[], i: number) => a.filter((_, k) => k !== i);
export const toggle = (a: number[], i: number) => set(a, i, a[i] ? 0 : 1);

export function Loading() {
  return <div className="h-96 animate-pulse rounded-xl bg-line/40" />;
}

/** 통계 4칸 */
export function Stats({ items }: { items: [string, ReactNode, ReactNode?, Tone?][] }) {
  return (
    <StatGrid>
      {items.map(([l, v, s, t]) => (
        <Stat key={l} label={l} value={v} sub={s} tone={t} />
      ))}
    </StatGrid>
  );
}

/** 숫자 값 선택 상자 */
export function Sel({ label, value, onChange, options, hint }: { label: string; value: number; onChange: (v: number) => void; options: [number, string][]; hint?: ReactNode }) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <select id={id} className="field" value={value} onChange={(e) => onChange(+e.target.value)}>
          {options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/** -1 = 선택 안 함 을 포함한 옵션 */
export const opts = (labels: string[], none = "선택"): [number, string][] => [[-1, none], ...labels.map((l, i): [number, string] => [i, l])];

export function Text({ label, value, onChange, placeholder, area, type, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; area?: boolean; type?: string; hint?: ReactNode }) {
  return (
    <Field label={label} hint={hint}>
      {(id) =>
        area ? (
          <textarea id={id} className="field" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input id={id} type={type} className="field" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        )
      }
    </Field>
  );
}

/** 번호표·입력·삭제 버튼이 있는 한 줄 */
export function Row({ tag, children, onDelete, deleteLabel }: { tag?: ReactNode; children: ReactNode; onDelete?: () => void; deleteLabel?: string }) {
  return (
    <div className="flex items-center gap-2">
      {tag != null && <span className="shrink-0 rounded-md bg-surface-2 px-2 py-1 text-[12px] font-semibold text-mut">{tag}</span>}
      <div className="min-w-0 flex-1">{children}</div>
      {onDelete && (
        <Button variant="subtle" size="sm" ariaLabel={deleteLabel ?? "삭제"} onClick={onDelete}>
          ✕
        </Button>
      )}
    </div>
  );
}

export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick}>
      + {children}
    </Button>
  );
}

/** 경고 묶음 */
export function Flags({ items }: { items: [Tone, string][] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([t, s], i) => (
        <Pill key={i} tone={t}>
          {s}
        </Pill>
      ))}
    </div>
  );
}

/** 하위 탭 (11~16장) */
export function SubTabs({ tabs, value, onChange }: { tabs: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1">
      {tabs.map((t, i) => (
        <button
          key={t}
          role="tab"
          type="button"
          aria-selected={value === i}
          onClick={() => onChange(i)}
          className={cx("rounded-lg px-3 py-1.5 text-[14px] font-semibold transition", value === i ? "bg-accent text-accent-ink" : "text-mut hover:bg-surface-2 hover:text-ink")}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

/** 표 */
export function Table({ head, rows, minWidth = 560 }: { head: ReactNode[]; rows: ReactNode[][]; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]" style={{ minWidth }}>
        <thead className="text-left text-mut">
          <tr className="border-b border-line">
            {head.map((h, i) => (
              <th key={i} className="px-1.5 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line align-top last:border-0">
              {r.map((c, k) => (
                <td key={k} className="px-1.5 py-2">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** ○◐● 램프 */
export function Lamp({ level }: { level: number }) {
  const c = level === 2 ? "bg-bad" : level === 1 ? "bg-warn" : "bg-line";
  return <i aria-hidden className={cx("inline-block h-3 w-3 shrink-0 rounded-full ring-2 ring-surface", c)} />;
}
