/** 레이더 차트. values는 0~max, prev는 비교용 점선 */
export function Radar({ labels, values, prev, max = 5, ariaLabel }: { labels: string[]; values: number[]; prev?: number[] | null; max?: number; ariaLabel: string }) {
  const n = labels.length,
    cx = 170,
    cy = 150,
    R = 100;
  const pt = (i: number, v: number): [number, number] => {
    const t = -Math.PI / 2 + ((2 * Math.PI) / n) * i;
    return [cx + ((R * v) / max) * Math.cos(t), cy + ((R * v) / max) * Math.sin(t)];
  };
  const poly = (arr: number[]) => arr.map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(",")).join(" ");
  return (
    <svg viewBox="0 0 340 300" role="img" aria-label={ariaLabel} className="mx-auto w-full max-w-[340px]">
      {Array.from({ length: max }, (_, k) => k + 1).map((k) => {
        const q = pt(0, k);
        return (
          <g key={k}>
            <polygon points={poly(Array(n).fill(k))} fill="none" stroke="var(--line)" />
            <text x={q[0] + 4} y={q[1] + 3} className="chart-text">
              {k}
            </text>
          </g>
        );
      })}
      {labels.map((l, i) => {
        const o = pt(i, max),
          q = pt(i, max * 1.15),
          anchor = q[0] < cx - 6 ? "end" : q[0] > cx + 6 ? "start" : "middle";
        return (
          <g key={l}>
            <line x1={cx} y1={cy} x2={o[0]} y2={o[1]} stroke="var(--line)" />
            <text x={q[0]} y={q[1] + (q[1] < cy - R * 0.9 ? -2 : q[1] > cy + R * 0.9 ? 10 : 4)} textAnchor={anchor} className="chart-label">
              {l}
            </text>
          </g>
        );
      })}
      {prev && <polygon points={poly(prev.map((v) => v || 0))} fill="none" stroke="var(--mut)" strokeWidth={2} strokeDasharray="5 4" />}
      {values.some(Boolean) && (
        <>
          <polygon points={poly(values)} fill="var(--accent)" fillOpacity={0.22} stroke="var(--accent)" strokeWidth={2.5} />
          {values.map((v, i) => {
            if (!v) return null;
            const q = pt(i, v);
            return <circle key={i} cx={q[0]} cy={q[1]} r={3.5} fill="var(--accent)" />;
          })}
        </>
      )}
    </svg>
  );
}
