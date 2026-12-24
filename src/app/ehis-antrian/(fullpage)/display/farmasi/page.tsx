import type { Metadata } from "next";
import DisplayFarmasi from "@/components/antrean/display/DisplayFarmasi";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { antrianNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Display farmasi" };

export default async function Page() {
  await requireNavMenu(antrianNav, "/ehis-antrian/display/farmasi", "/ehis-antrian");
  return <DisplayFarmasi />;
}
