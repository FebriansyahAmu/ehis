import type { Metadata } from "next";
import KonfigurasiEklaimPage from "@/components/eklaim/konfigurasi/KonfigurasiEklaimPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { eklaimNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "E-Klaim · Konfigurasi" };

// Konfigurasi konektor E-Klaim (C-A22, EG-19) — gerbang menu `eklaim.konfigurasi:read`; simpan butuh `:update`
// (ditegakkan API). Data dimuat di klien: halaman memuat isian rahasia-sebagian (URL, status kunci) yang tidak
// perlu ikut HTML awal.
export default async function EhisEklaimKonfigurasiPage() {
  await requireNavMenu(eklaimNav, "/ehis-eklaim/konfigurasi", "/ehis-eklaim");
  return <KonfigurasiEklaimPage />;
}
