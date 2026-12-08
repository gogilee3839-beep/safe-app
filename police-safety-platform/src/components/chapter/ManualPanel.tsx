"use client";
import { Fragment, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { ManualContent } from "@/content/learn";
import { Card } from "@/components/ui";

/** **굵게** 표기를 <b>로 */
function Md({ t }: { t: string }) {
  const parts = t.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[15px] font-semibold">{children}</h3>;
}

export function ManualPanel({ no }: { no: number }) {
  const [m, setM] = useState<ManualContent | null | undefined>(undefined);
  useEffect(() => {
    api<ManualContent>(`/api/content/manual/${no}`).then(setM, () => setM(null));
  }, [no]);
  if (m === undefined) return <div className="h-64 animate-pulse rounded-xl bg-line/40" />;
  if (m === null) return <Card>이 장의 사용 설명서가 없습니다.</Card>;
  return (
    <Card>
      <div className="space-y-5 text-[14px]">
        <div className="space-y-2">
          <H>1. 이 도구는 무엇인가요?</H>
          <p>
            <Md t={m.what} />
          </p>
        </div>
        <div className="space-y-2">
          <H>2. 언제 쓰나요?</H>
          <ul className="list-disc space-y-1 pl-5">
            {m.when.map((x, i) => (
              <li key={i}>
                <Md t={x} />
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2">
          <H>3. 이렇게 써요</H>
          <ol className="list-decimal space-y-1.5 pl-5">
            {m.steps.map((x, i) => (
              <li key={i}>
                <Md t={x} />
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-2">
          <H>4. 결과 읽는 법</H>
          <dl className="divide-y divide-line rounded-lg border border-line">
            {m.reading.map(([a, b], i) => (
              <div key={i} className="grid gap-1 px-3 py-2 sm:grid-cols-[200px_1fr]">
                <dt className="font-semibold">
                  <Md t={a} />
                </dt>
                <dd className="text-mut">
                  <Md t={b} />
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-[12px] text-mut">⚠️ 숫자 기준은 참고 문헌에 고정된 숫자가 아니라 관서·부서 실정에 맞게 조정하는 기본 기준이에요. 설정 화면에서 바꿀 수 있어요.</p>
        </div>
        <div className="space-y-2">
          <H>5. 자주 하는 실수와 꿀팁</H>
          <ul className="list-disc space-y-1 pl-5">
            {m.tips.map((x, i) => (
              <li key={i}>
                <Md t={x} />
              </li>
            ))}
          </ul>
        </div>
        <p className="rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-mut">
          🔒 대외비: 결과에 기관 이름과 내부 내용이 들어가요. 밖으로 보내기 전에 꼭 확인하세요.
          {m.basis && (
            <>
              <br />
              📖 교재 근거: <Md t={m.basis} />
            </>
          )}
        </p>
      </div>
    </Card>
  );
}
