import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CHAPTER_NOS, chapterInfo } from "@/content/chapters";
import { ChapterView } from "@/components/chapter/ChapterView";

export function generateStaticParams() {
  return CHAPTER_NOS.map((n) => ({ n: String(n) }));
}

export default async function Page({ params }: PageProps<"/chapters/[n]">) {
  const no = Number((await params).n);
  if (!chapterInfo(no)) notFound();
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-line/40" />}>
      <ChapterView no={no} />
    </Suspense>
  );
}
