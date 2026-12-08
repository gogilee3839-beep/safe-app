import type { Metadata } from "next";
import { ReportEditor } from "@/components/report/ReportEditor";

export const metadata: Metadata = { title: "AI 개발 기록" };

export default function Page() {
  return <ReportEditor />;
}
