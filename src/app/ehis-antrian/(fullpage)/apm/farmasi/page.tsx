import type { Metadata } from "next";
import ApmFarmasiPage from "@/components/antrean/apm/farmasi/ApmFarmasiPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { antrianNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Anjungan farmasi" };

export default async function AnjunganFarmasiPage() {
  await requireNavMenu(antrianNav, "/ehis-antrian/apm/farmasi", "/ehis-antrian");
  return <ApmFarmasiPage />;
}
