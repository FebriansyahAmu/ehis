import type { Metadata } from "next";
import { Suspense } from "react";
import LabPageView from "@/components/lab/LabPageView";
import { requireCareService } from "@/lib/auth/requireCareService";

export const metadata: Metadata = { title: "Laboratorium" };

// Worklist + ringkasan dibaca dari DB (medicalrecord.LabOrder · GET /lab/orders?aktif=1) di LabPageView.
export default async function LaboratoriumPage() {
  await requireCareService("/ehis-care/laboratorium");
  // Suspense: LabPageView membaca ?tab= / ?sub= (useSearchParams).
  return (
    <Suspense>
      <LabPageView />
    </Suspense>
  );
}
