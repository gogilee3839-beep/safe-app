/** 여러 계열 레이더 (0~100%). 값이 null이면 0으로 그리고 점은 생략 */
export function MultiRadar({ labels, series, ariaLabel }: { labels: string[]; series: { name: string; color: string; values: (number | null)[] }[]; ariaLabel: string }) {
  const W = 340,
    H = 320,
    cx = 170,
    cy = 160,
    R = 110,
    n = labels.length;
  const ang = (k: number) => -Math.PI / 2 + (k * 2 * Math.PI) / n;
  const pt = (k: number, v: number): [number, number] => [cx + Math.cos(ang(k)) * R * (v / 100), cy + Math.sin(ang(k)) * R * (v / 100)];
  return (
    <div>
      <svg viewBox={`-50 0 ${W + 100} ${H}`} role="img" aria-label={ariaLabel} className="mx-auto w-full max-w-[400px]">
        {[25, 50, 75, 100].map((l) => (
          <polygon key={l} points={labels.map((_, k) => pt(k, l).join(",")).join(" ")} fill="none" stroke="var(--line)" />
        ))}
        {labels.map((p, k) => {
          const [x, y] = pt(k, 100),
            [lx, ly] = pt(k, 124);
          return (
            <g key={p}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--line)" />
              <text x={lx} y={ly + 4} textAnchor={Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end"} className="chart-label">
                {p}
              </text>
            </g>
          );
        })}
        {series.map((s) =>
          s.values.every((x) => x == null) ? null : (
            <g key={s.name}>
              <polygon points={s.values.map((x, k) => pt(k, x ?? 0).join(",")).join(" ")} fill={s.color} fillOpacity={0.12} stroke={s.color} strokeWidth={2} />
              {s.values.map((x, k) => (x == null ? null : <circle key={k} cx={pt(k, x)[0]} cy={pt(k, x)[1]} r={3} fill={s.color} />))}
            </g>
          ),
        )}
      </svg>
      <p className="flex justify-center gap-4 text-[12px] text-mut">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </p>
    </div>
  );
}
