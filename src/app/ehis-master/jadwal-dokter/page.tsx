import type { Metadata } from "next";
import { JadwalDokterPage } from "@/components/master/jadwal-dokter/JadwalDokterPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { masterNav } from "@/lib/navigation";
import { jadwalDokterService } from "@/lib/services/master/jadwalDokterService";

export const metadata: Metadata = { title: "Jadwal Dokter — Master" };

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireNavMenu(masterNav, "/ehis-master/jadwal-dokter", "/ehis-master");
  const awal = await jadwalDokterService.list({}).catch(() => null);
  return <JadwalDokterPage awal={awal} />;
}
