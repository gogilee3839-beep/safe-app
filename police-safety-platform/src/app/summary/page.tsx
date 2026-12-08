import type { Metadata } from "next";
import { Summary } from "@/components/summary/Summary";

export const metadata: Metadata = { title: "종합·저장" };

export default function Page() {
  return <Summary />;
}
