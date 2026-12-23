import type { Metadata } from "next";
import { MonitoringPage } from "@/components/antrean/monitoring/MonitoringPage";
import { hariIni } from "@/lib/antrean/aturan/tanggal";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { systemClock } from "@/lib/core/clock";
import { antrianNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Monitoring — Antrean" };

export default async function Page() {
  await requireNavMenu(antrianNav, "/ehis-antrian/monitoring", "/ehis-antrian");
  return <MonitoringPage hariIniServer={hariIni(systemClock.now())} />;
}
