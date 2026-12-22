import type { Metadata } from "next";
import { PengaturanPage } from "@/components/antrean/pengaturan/PengaturanPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { antrianNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Pengaturan — Antrean" };

export default async function Page() {
  await requireNavMenu(antrianNav, "/ehis-antrian/pengaturan", "/ehis-antrian");
  return <PengaturanPage />;
}
