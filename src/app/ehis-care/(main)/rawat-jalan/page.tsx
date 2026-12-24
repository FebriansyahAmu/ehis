import type { Metadata } from "next";
import { Suspense } from "react";
import RJPageView from "@/components/rawat-jalan/RJPageView";
import { requireCareService } from "@/lib/auth/requireCareService";

export const metadata: Metadata = { title: "Rawat Jalan" };

export default async function RawatJalanPage() {
  await requireCareService("/ehis-care/rawat-jalan");
  // Landing DB-driven (antrean poli · worklist · konsultasi). Tanpa data mock. Pendaftaran
  // kunjungan = wewenang loket /ehis-registration (tak ada tombol "Kunjungan baru" di sini).
  return (
    <Suspense>
      <RJPageView />
    </Suspense>
  );
}
