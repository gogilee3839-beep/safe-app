"use client";
import type { Cfg } from "@/domain/config";
import { band10, score10, type RiskItem } from "@/domain/chapters/ch10";

const fill: Record<string, string> = { ok: "var(--ok-soft)", warn: "var(--warn-soft)", bad: "var(--bad-soft)", "": "var(--surface-2)" };

/** 확률×영향 5×5 위험 지도 */
export function RiskMap({ items, sel, showResidual, cfg, onSelect }: { items: RiskItem[]; sel: number; showResidual: boolean; cfg: Cfg; onSelect: (j: number) => void }) {
  const W = 420,
    H = 420,
    L = 56,
    T = 14,
    cs = (W - L - 14) / 5,
    ch = (H - T - 46) / 5;
  const X = (p: number) => L + (p - 0.5) * cs;
  const Y = (i: number) => T + (5 - i + 0.5) * ch;
  const used: Record<string, number> = {};
  const place = (p: number, i: number): [number, number] => {
    const key = `${p}-${i}`;
    const n = (used[key] = (used[key] ?? -1) + 1);
    return [X(p) + ((n % 3) - 1) * 22, Y(i) + ((Math.floor(n / 3) % 3) - 1) * 20];
  };
  const dots = items.map((x, j) => ({ x, j })).filter((o) => o.x.n.trim());
  const pos = dots.map(({ x, j }) => {
    const a = place(+x.p, +x.i);
    const r = showResidual && score10(x.rp, x.ri) ? place(+x.rp, +x.ri) : null;
    return { x, j, a, r };
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="확률×영향 위험 지도" className="w-full max-w-[460px]">
      <defs>
        <marker id="ah10" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0,0L10,5L0,10z" fill="var(--mut)" />
        </marker>
      </defs>
      {[1, 2, 3, 4, 5].flatMap((i) =>
        [1, 2, 3, 4, 5].map((p) => (
          <g key={`${p}-${i}`}>
            <rect x={L + (p - 1) * cs} y={T + (5 - i) * ch} width={cs} height={ch} fill={fill[band10(p * i, cfg)[0]]} stroke="var(--surface)" strokeWidth={2} />
            <text x={L + (p - 1) * cs + 5} y={T + (5 - i) * ch + 14} className="chart-text">
              {p * i}
            </text>
          </g>
        )),
      )}
      {[1, 2, 3, 4, 5].map((k) => (
        <g key={k}>
          <text x={X(k)} y={H - 28} textAnchor="middle" className="chart-label">
            {k}
          </text>
          <text x={L - 10} y={Y(k) + 4} textAnchor="end" className="chart-label">
            {k}
          </text>
        </g>
      ))}
      <text x={L + (W - L - 14) / 2} y={H - 8} textAnchor="middle" className="chart-text">
        발생 확률 →
      </text>
      <text transform={`translate(16 ${T + (H - T - 46) / 2}) rotate(-90)`} textAnchor="middle" className="chart-text">
        영향 →
      </text>
      {pos.map(({ j, a, r }) => r && <line key={`l${j}`} x1={a[0]} y1={a[1]} x2={r[0]} y2={r[1]} stroke="var(--mut)" strokeWidth={1.5} strokeDasharray="4 3" markerEnd="url(#ah10)" />)}
      {pos.map(
        ({ j, r }) =>
          r && (
            <g key={`r${j}`} onClick={() => onSelect(j)} className="cursor-pointer">
              <circle cx={r[0]} cy={r[1]} r={9} fill="var(--surface)" stroke="var(--mut)" strokeWidth={1.5} />
              <text x={r[0]} y={r[1] + 3.5} textAnchor="middle" fontSize={10} fill="var(--mut)">
                {j + 1}
              </text>
            </g>
          ),
      )}
      {pos.map(({ x, j, a }) => (
        <g
          key={`d${j}`}
          role="button"
          tabIndex={0}
          aria-label={`${j + 1}번 ${x.n}, 점수 ${score10(x.p, x.i)}`}
          onClick={() => onSelect(j)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(j)}
          className="cursor-pointer outline-none"
        >
          <circle cx={a[0]} cy={a[1]} r={sel === j ? 13 : 11} fill={sel === j ? "var(--ink)" : "var(--accent)"} stroke="var(--surface)" strokeWidth={2} />
          <text x={a[0]} y={a[1] + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--surface)">
            {j + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
