import type { Metadata } from "next";
import { redirect } from "next/navigation";
import KlaimDetailPage from "@/components/eklaim/detail/KlaimDetailPage";
import RuangKerjaKlaim from "@/components/eklaim/ruangKerja/RuangKerjaKlaim";

interface RouteParams {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ tab?: string }>;
}

export const metadata: Metadata = { title: "E-Klaim · Ruang Kerja Klaim" };

// Klaim alur WS 5.10 (worklist /ehis-eklaim/klaim) → ruang kerja koding & grouping iDRG.
// ID mock lama `CLM-…` (board klaim lama, banding, rekonsiliasi) masih memakai halaman detail lama
// sampai halaman-halaman itu dipindah ke alur baru. `new` (tautan lama dari invoice) → daftar Belum diklaim.
export default async function Page({ params, searchParams }: RouteParams) {
  const { id } = await params;
  if (id === "new") redirect("/ehis-eklaim/klaim?tab=kandidat");
  if (id.startsWith("CLM-")) {
    const sp = searchParams ? await searchParams : undefined;
    return <KlaimDetailPage id={id} initialTab={sp?.tab} />;
  }
  return <RuangKerjaKlaim key={id} id={id} />;
}
