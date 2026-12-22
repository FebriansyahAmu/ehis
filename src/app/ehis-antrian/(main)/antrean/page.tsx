import type { Metadata } from "next";
import { AntreanListPage } from "@/components/antrean/board/AntreanListPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { antrianNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Antrean List — Antrean" };

export default async function Page() {
  await requireNavMenu(antrianNav, "/ehis-antrian/antrean", "/ehis-antrian");
  return <AntreanListPage />;
}
