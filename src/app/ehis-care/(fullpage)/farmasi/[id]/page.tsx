import type { Metadata } from "next";
import FarmasiOrderDetail from "@/components/farmasi/FarmasiOrderDetail";

export const metadata: Metadata = { title: "Farmasi · Detail Order" };

export default async function FarmasiOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FarmasiOrderDetail key={id} id={id} />;
}
