import type { ReactNode } from "react";

/** 입력(왼쪽) | 결과·해석(오른쪽, 넓은 화면에서 고정) */
export function ToolLayout({ stats, main, aside }: { stats?: ReactNode; main: ReactNode; aside: ReactNode }) {
  return (
    <div className="space-y-6">
      {stats}
      <div className="xl:hidden">
        <a
          href="#tool-aside"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] font-semibold text-accent hover:border-accent hover:bg-accent-soft"
        >
          판정·해석 결과 바로 보기 ↓
        </a>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">{main}</div>
        <aside id="tool-aside" className="space-y-4 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:self-start xl:overflow-y-auto xl:pr-1">
          {aside}
        </aside>
      </div>
    </div>
  );
}

export function AsideTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-[13px] font-bold tracking-wide text-mut">{children}</h3>;
}
