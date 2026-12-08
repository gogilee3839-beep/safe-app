import type { Metadata } from "next";
import { AdminView } from "@/components/admin/AdminView";

export const metadata: Metadata = { title: "계정 관리" };

export default function Page() {
  return <AdminView />;
}
