import Link from "next/link";
import { PageHeader } from "./PageHeader";

/** 다음 단계(P3)에서 만들 화면 자리 */
export function Planned({ title, lead, items }: { title: string; lead: string; items: string[] }) {
  return (
    <>
      <PageHeader eyebrow="다음 단계에서 제공" title={title} lead={lead} />
      <section className="rounded-xl border border-dashed border-line bg-surface p-6">
        <p className="mb-3 text-[14px] font-semibold text-ink">이 화면에 들어갈 기능</p>
        <ul className="list-disc space-y-1 pl-5 text-[14px] text-mut">
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] text-mut">
          1~16장 도구는 모두 쓸 수 있고, 이 화면은 다음 단계(P3)에서 만듭니다.{" "}
          <Link href="/" className="text-accent underline">
            대시보드로
          </Link>
        </p>
      </section>
    </>
  );
}
