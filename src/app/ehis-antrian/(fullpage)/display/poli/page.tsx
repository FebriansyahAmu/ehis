import type { Metadata } from "next";
import DisplayPoli from "@/components/antrean/display/DisplayPoli";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { antrianNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Display poliklinik" };

export default async function Page() {
  await requireNavMenu(antrianNav, "/ehis-antrian/display/poli", "/ehis-antrian");
  return <DisplayPoli />;
}
