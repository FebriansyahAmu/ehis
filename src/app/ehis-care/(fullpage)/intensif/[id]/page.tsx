import type { Metadata } from "next";
import RIRecordResolver from "@/components/rawat-inap/RIRecordResolver";

export const metadata: Metadata = { title: "Perawatan Intensif" };

export default async function HalamanRekamIntensif({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RIRecordResolver key={id} id={id} area="Intensif" />;
}
