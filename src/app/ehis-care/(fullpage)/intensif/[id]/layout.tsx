import type { ReactNode } from "react";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireCareService } from "@/lib/auth/requireCareService";

export default async function LayoutRekamIntensif({ children }: { children: ReactNode }) {
  await requireCareService(HALAMAN_AREA.Intensif.href);
  return <LayarPenuh>{children}</LayarPenuh>;
}
