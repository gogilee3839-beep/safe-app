"use client";
import { useState } from "react";
import { time6, type Task6 } from "@/domain/chapters/ch06";

const COLOR = ["var(--mut)", "var(--accent)", "var(--ok)", "var(--warn)"];

/** 실행 단계 간트 차트 (원본 gantt6) */
export function Gantt({ tasks }: { tasks: Task6[] }) {
  const [now] = useState(() => Date.now());
  const T = tasks.filter((t) => t.s && t.e && time6(t.e) >= time6(t.s));
  if (!T.length) return null;
  const mn = Math.min(...T.map((t) => time6(t.s)), now),
    mx = Math.max(...T.map((t) => time6(t.e)), now),
    sp = Math.max(mx - mn, 864e5 * 7),
    L = 150,
    W = 480;
  const X = (v: number) => L + ((v - mn) / sp) * W,
    H = 34 + T.length * 28;
  const months: Date[] = [];
  for (let d = new Date(new Date(mn).getFullYear(), new Date(mn).getMonth(), 1); d.getTime() <= mx; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 680 ${H + 4}`} role="img" aria-label="실행 단계 간트 차트" className="min-w-[560px]">
        {months.map((d) => {
          const x = X(Math.max(d.getTime(), mn));
          return (
            <g key={d.getTime()}>
              <line x1={x} y1={22} x2={x} y2={H} stroke="var(--line)" />
              <text x={x + 3} y={15} className="chart-text">
                {d.getFullYear() % 100}.{d.getMonth() + 1}
              </text>
            </g>
          );
        })}
        {T.map((t, i) => {
          const y = 28 + i * 28,
            a = X(time6(t.s)),
            b = X(time6(t.e)),
            od = time6(t.e) < now && t.st !== 2;
          return (
            <g key={i}>
              <text x={6} y={y + 14} className="chart-label">
                {t.t.length > 12 ? t.t.slice(0, 12) + "…" : t.t}
              </text>
              <rect x={a} y={y} width={Math.max(b - a, 6)} height={19} rx={4} fill={od ? "var(--bad)" : COLOR[t.st]} fillOpacity={t.st === 0 && !od ? 0.45 : 1} />
              {od && (
                <text x={Math.max(b, a + 6) + 5} y={y + 14} fontSize={11} fontWeight={700} fill="var(--bad)">
                  지연
                </text>
              )}
            </g>
          );
        })}
        <line x1={X(now)} y1={22} x2={X(now)} y2={H} stroke="var(--warn)" strokeWidth={2} strokeDasharray="4 3" />
        <text x={X(now) + 3} y={H} fontSize={11} fill="var(--warn)">
          오늘
        </text>
      </svg>
      <p className="mt-1 flex flex-wrap gap-3 text-[12px] text-mut">
        {["시작 전", "진행 중", "완료", "보류"].map((l, i) => (
          <span key={l} className="flex items-center gap-1">
            <i className="h-3 w-3 rounded-sm" style={{ background: COLOR[i], opacity: i === 0 ? 0.45 : 1 }} />
            {l}
          </span>
        ))}
        <span className="flex items-center gap-1">
          <i className="h-3 w-3 rounded-sm bg-bad" />
          기한 지난 미완료
        </span>
      </p>
    </div>
  );
}
