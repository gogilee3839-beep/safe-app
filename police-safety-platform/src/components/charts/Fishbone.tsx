import { lines6 } from "@/domain/chapters/ch06";

/** 피쉬본 다이어그램 (원본 fish6) */
export function Fishbone({ head, cats }: { head: string; cats: [string, string][] }) {
  const m = cats.length,
    top = Math.ceil(m / 2),
    bot = m - top;
  const h = (head || "문제").trim() || "문제";
  const hl = (h.match(/.{1,7}/g) ?? ["문제"]).slice(0, 3);
  return (
    <div className="overflow-x-auto">
      <svg viewBox="0 0 680 320" role="img" aria-label="피쉬본 다이어그램" className="min-w-[560px]">
        <line x1={20} y1={160} x2={545} y2={160} stroke="var(--ink)" strokeWidth={3} />
        <rect x={545} y={116} width={128} height={88} rx={12} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.5} />
        {hl.map((l, i) => (
          <text key={i} x={609} y={160 - (hl.length - 1) * 8 + i * 16 + 4} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--ink)">
            {l}
            {i === 2 && h.length > 21 ? "…" : ""}
          </text>
        ))}
        {cats.map((k, i) => {
          const up = i % 2 === 0,
            j = Math.floor(i / 2),
            n = up ? top : bot,
            x = 500 - j * (460 / Math.max(n, 1)),
            ye = up ? 42 : 278,
            xe = x - 70;
          const L = lines6(k[1]);
          return (
            <g key={i}>
              <line x1={x} y1={160} x2={xe} y2={ye} stroke="var(--accent)" strokeWidth={2} />
              <text x={xe} y={up ? 30 : 298} textAnchor="middle" className="chart-label">
                {(k[0] || "범주").slice(0, 8)}
              </text>
              {L.slice(0, 5).map((t, q) => {
                const yy = up ? 62 + q * 19 : 258 - q * 19,
                  xx = x - (Math.abs(yy - 160) / 118) * 70;
                return (
                  <text key={q} x={xx - 12} y={yy} textAnchor="end" fontSize={11} fill="var(--ink)">
                    {t.length > 9 ? t.slice(0, 9) + "…" : t}
                  </text>
                );
              })}
              {L.length > 5 && (
                <text x={xe + 6} y={up ? 48 : 276} className="chart-text">
                  +{L.length - 5}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
