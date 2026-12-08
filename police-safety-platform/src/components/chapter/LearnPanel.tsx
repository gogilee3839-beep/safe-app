"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { LearnContent } from "@/content/learn";
import { useWorkspace } from "@/stores/workspace";
import { toast } from "@/stores/toast";
import { Card, Chip } from "@/components/ui";

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-[15px] font-semibold text-ink">
        <span className="mr-1.5 text-accent">{n}.</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function LearnPanel({ no, pages }: { no: number; pages?: string }) {
  const [c, setC] = useState<LearnContent | null>(null);
  const learned = useWorkspace((s) => !!s.learned[no]);
  const patch = useWorkspace((s) => s.patch);
  useEffect(() => {
    api<LearnContent>(`/api/content/learn/${no}`).then(setC);
  }, [no]);
  if (!c) return <div className="h-64 animate-pulse rounded-xl bg-line/40" />;

  let k = 0;
  return (
    <Card>
      <div className="space-y-6">
        <p className="rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-mut">
          {no}장 서브노트({pages || "교재"})를 요약한 내부 학습 자료입니다. 밖으로 배포하기 전에는 교재 저작권과 보안을 확인하세요.
        </p>
        {c.objectives.length > 0 && (
          <Section n={++k} title="학습 목표">
            <ul className="list-disc space-y-1 pl-5 text-[14px]">
              {c.objectives.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </Section>
        )}
        {c.summary && (
          <Section n={++k} title="핵심 요지">
            <p className="text-[14px]">{c.summary}</p>
          </Section>
        )}
        {c.easy.length > 0 && (
          <Section n={++k} title="쉬운 설명">
            {c.easy.map((x, i) => (
              <p key={i} className="rounded-lg bg-accent-soft px-3 py-2 text-[14px]">
                {x}
              </p>
            ))}
          </Section>
        )}
        {c.terms.length > 0 && (
          <Section n={++k} title="용어">
            <dl className="divide-y divide-line rounded-lg border border-line text-[14px]">
              {c.terms.map(([t, d]) => (
                <div key={t} className="grid gap-1 px-3 py-2 sm:grid-cols-[180px_1fr]">
                  <dt className="font-semibold">{t}</dt>
                  <dd className="text-mut">{d}</dd>
                </div>
              ))}
            </dl>
          </Section>
        )}
        <Section n={++k} title="경찰 사례와 현장 적용">
          {c.cases.length + c.applications.length === 0 ? (
            <p className="text-[14px] text-mut">공개 자료나 관서 사례(비식별 처리)를 반영해 채울 예정입니다.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {c.cases.map(([t, b, src]) => (
                <div key={t} className="rounded-lg border border-line p-3 text-[14px]">
                  <p className="font-semibold">{t}</p>
                  <p className="mt-1">{b}</p>
                  <p className="mt-1 text-[12px] text-mut">출처: {src} · 공개 자료 기준이며, 수치는 최신 자료로 확인하세요.</p>
                </div>
              ))}
              {c.applications.map((x, i) => (
                <div key={i} className="rounded-lg border border-line border-l-4 border-l-accent p-3 text-[14px]">
                  <p className="font-semibold">현장 적용 예</p>
                  <p className="mt-1">{x}</p>
                </div>
              ))}
            </div>
          )}
        </Section>
        {c.laws.length > 0 && (
          <Section n={++k} title="관련 국내 기준">
            <dl className="divide-y divide-line rounded-lg border border-line text-[14px]">
              {c.laws.map(([t, d, src]) => (
                <div key={t} className="grid gap-1 px-3 py-2 sm:grid-cols-[220px_1fr]">
                  <dt className="font-semibold">{t}</dt>
                  <dd>
                    {d}
                    <span className="block text-[12px] text-mut">확인처: {src}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
        )}
        <Section n={++k} title={`복습 문제${c.review.length ? ` (${c.review.length}문항)` : ""}`}>
          {c.review.length ? (
            <>
              <p className="text-[13px] text-mut">먼저 스스로 답해 본 뒤 눌러서 모범 답안을 확인하세요.</p>
              <div className="space-y-2">
                {c.review.map(([q, a], i) => (
                  <details key={i} className="rounded-lg border border-line px-3 py-2 text-[14px]">
                    <summary className="cursor-pointer font-medium">
                      Q{i + 1}. {q}
                    </summary>
                    <p className="mt-2 border-t border-line pt-2 text-mut">{a}</p>
                  </details>
                ))}
              </div>
            </>
          ) : (
            <p className="text-[14px] text-mut">복습 문제가 없습니다.</p>
          )}
        </Section>
        <div className="border-t border-line pt-4">
          <Chip on={learned} onToggle={() => patch({ learned: { [no]: !learned } }).then(() => toast(learned ? "학습 완료를 해제했습니다" : "학습 완료로 표시했습니다"))}>
            이 장 학습을 마쳤어요
          </Chip>
        </div>
      </div>
    </Card>
  );
}
