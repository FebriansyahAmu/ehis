import type { Metadata } from "next";
import { KriteriaIntensifPage } from "@/components/master/kriteria-intensif/KriteriaIntensifPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { masterNav } from "@/lib/navigation";
import { kriteriaIntensifService } from "@/lib/services/intensif/kriteriaIntensifService";

export const metadata: Metadata = { title: "Kriteria Intensif · Master" };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireNavMenu(masterNav, "/ehis-master/kriteria-intensif", "/ehis-master");
  return <KriteriaIntensifPage awal={await kriteriaIntensifService.daftar().catch(() => null)} />;
}
