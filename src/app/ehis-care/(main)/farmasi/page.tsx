import type { Metadata } from "next";
import { Suspense } from "react";
import FarmasiPageView from "@/components/farmasi/FarmasiPageView";
import { hariIni } from "@/lib/antrean/aturan/tanggal";
import { requireCareService } from "@/lib/auth/requireCareService";
import { systemClock } from "@/lib/core/clock";

export const metadata: Metadata = { title: "Farmasi" };

export default async function FarmasiPage() {
  await requireCareService("/ehis-care/farmasi");
  // Suspense: FarmasiPageView membaca ?tab= (useSearchParams).
  return (
    <Suspense>
      <FarmasiPageView hariIniServer={hariIni(systemClock.now())} />
    </Suspense>
  );
}
