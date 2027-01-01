import type { Metadata } from "next";
import { HalamanKonsultasi } from "@/components/konsultasi/HalamanKonsultasi";
import { requireIzin } from "@/lib/auth/requireIzin";

export const metadata: Metadata = { title: "Jawab Konsultasi" };

export default async function KonsultasiPage({ params }: { params: Promise<{ id: string }> }) {
  await requireIzin("clinical.konsultasi:update", "/ehis-care");
  return <HalamanKonsultasi konsultasiId={(await params).id} />;
}
