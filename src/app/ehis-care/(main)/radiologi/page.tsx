import type { Metadata } from "next";
import { Suspense } from "react";
import RadPageView from "@/components/rad/RadPageView";
import { requireCareService } from "@/lib/auth/requireCareService";

export const metadata: Metadata = { title: "Radiologi" };

// Worklist + ringkasan dibaca dari DB (medicalrecord.RadOrder · GET /rad/orders?aktif=1) di RadPageView.
export default async function RadiologiPage() {
  await requireCareService("/ehis-care/radiologi");
  // Suspense: RadPageView membaca ?tab= / ?sub= (useSearchParams).
  return (
    <Suspense>
      <RadPageView />
    </Suspense>
  );
}
