import type { Metadata } from "next";
import RuanganPage from "@/components/master/ruangan/RuanganPage";
import { siapkanMuatAwal } from "@/lib/auth/muatAwal";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { masterNav } from "@/lib/navigation";
import { ruanganService } from "@/lib/services/ruanganService";

export const metadata: Metadata = { title: "Unit & Ruangan · Master" };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireNavMenu(masterNav, "/ehis-master/ruangan", "/ehis-master");
  const muat = await siapkanMuatAwal();
  const awal = await muat("master.ruangan", ruanganService.getTree);
  return <RuanganPage awal={awal ?? null} />;
}
