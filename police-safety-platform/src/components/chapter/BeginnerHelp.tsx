"use client";

export interface HelpTerm {
  term: string;
  desc: string;
}

export interface HelpRubricItem {
  score: string;
  label: string;
  desc: string;
}

export interface HelpRubric {
  title: string;
  items: HelpRubricItem[];
}

export function BeginnerHelp({
  summary = "처음이신가요? 용어 풀이 · 경찰 현장 채점 기준 보기",
  note,
  terms,
  rubrics,
}: {
  summary?: string;
  note?: string;
  terms?: HelpTerm[];
  rubrics?: HelpRubric[];
}) {
  return (
    <details className="mb-5 rounded-xl border border-accent/35 bg-accent-soft/40 px-4 py-3 text-[13px] text-ink">
      <summary className="cursor-pointer select-none font-semibold text-accent">{summary}</summary>
      <div className="mt-3 space-y-3 border-t border-accent/20 pt-3">
        {note && <p className="rounded-lg bg-surface px-3 py-2 text-ink">{note}</p>}

        {terms && terms.length > 0 && (
          <div>
            <p className="mb-1.5 text-[12px] font-semibold text-mut">어려운 용어 쉬운 풀이</p>
            <dl className="grid gap-2 sm:grid-cols-2">
              {terms.map((t) => (
                <div key={t.term} className="rounded-lg border border-line bg-surface px-3 py-2">
                  <dt className="font-semibold text-ink">{t.term}</dt>
                  <dd className="mt-0.5 text-[12px] text-mut">{t.desc}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {rubrics && rubrics.length > 0 && (
          <div className="space-y-2.5">
            {rubrics.map((r) => (
              <div key={r.title}>
                <p className="mb-1.5 text-[12px] font-semibold text-mut">{r.title}</p>
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {r.items.map((it) => (
                    <div key={it.score} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px]">
                      <span className="font-bold text-accent">{it.score}</span>{" "}
                      <span className="font-semibold text-ink">{it.label}</span>
                      <p className="mt-0.5 text-mut">{it.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </details>
  );
}
