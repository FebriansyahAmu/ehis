import { Suspense } from "react";
import type { Metadata } from "next";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import { PerawatanIntensifPage } from "@/components/intensif/PerawatanIntensifPage";
import { requireCareService } from "@/lib/auth/requireCareService";

export const metadata: Metadata = { title: "Perawatan Intensif" };

export default async function HalamanIntensif() {
  await requireCareService(HALAMAN_AREA.Intensif.href);
  return (
    <Suspense>
      <PerawatanIntensifPage />
    </Suspense>
  );
}
