import type { Metadata } from "next";
import { OrgChartView } from "@/components/org/OrgChartView";

export const metadata: Metadata = { title: "조직구성도" };

export default function Page() {
  return <OrgChartView />;
}
