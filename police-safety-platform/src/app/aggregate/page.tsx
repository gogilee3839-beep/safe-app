import type { Metadata } from "next";
import { AggregateView } from "@/components/aggregate/AggregateView";

export const metadata: Metadata = { title: "취합·비교" };

export default function Page() {
  return <AggregateView />;
}
