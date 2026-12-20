import type { Metadata } from "next";
import { Suspense } from "react";
import FarmasiPageView from "@/components/farmasi/FarmasiPageView";
import { requireCareService } from "@/lib/auth/requireCareService";

export const metadata: Metadata = { title: "Farmasi" };

export default async function FarmasiPage() {
  await requireCareService("/ehis-care/farmasi");
  // Suspense: FarmasiPageView membaca ?tab= (useSearchParams).
  return (
    <Suspense>
      <FarmasiPageView />
    </Suspense>
  );
}
