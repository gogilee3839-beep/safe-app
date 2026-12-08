import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, lead, aside }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-3xl">
        {eyebrow && <p className="mb-1 text-[13px] font-semibold text-accent">{eyebrow}</p>}
        <h1 className="text-[24px] font-bold leading-tight text-ink">{title}</h1>
        {lead && <p className="mt-2 text-[15px] text-mut">{lead}</p>}
      </div>
      {aside}
    </div>
  );
}
