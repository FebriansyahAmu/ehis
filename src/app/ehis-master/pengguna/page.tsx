import type { Metadata } from "next";
import { siapkanMuatAwal } from "@/lib/auth/muatAwal";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { masterNav } from "@/lib/navigation";
import PenggunaPage from "@/components/master/pengguna/PenggunaPage";
import { pegawaiService } from "@/lib/services/pegawaiService";
import { userService } from "@/lib/services/userService";

export const metadata: Metadata = { title: "Pengguna Sistem — Master" };

// Data master bisa berubah → render fresh per request (jangan di-cache statis saat build).
// Saat Redis siap, cache-aside ada di Service → SSR & client /api berbagi satu cache (API-RULES §6.1).
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireNavMenu(masterNav, "/ehis-master/pengguna", "/ehis-master");
  const muat = await siapkanMuatAwal();

  const [pegawai, pengguna] = await Promise.all([
    muat("master.pegawai", () => pegawaiService.listPegawai({ aktif: "true", limit: 50 })),
    muat("master.pengguna", () => userService.listUsers({ limit: 50 })),
  ]);

  return (
    <PenggunaPage
      initialPegawai={pegawai?.items ?? []}
      initialUsers={pengguna?.items ?? []}
      prefetched={pegawai !== undefined && pengguna !== undefined}
    />
  );
}
