import type { ReactNode } from "react";
import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireIzin } from "@/lib/auth/requireIzin";

export default async function LayoutRekamIntensif({ children }: { children: ReactNode }) {
  await requireIzin("clinical.rekammedis:read", "/ehis-care");
  return <LayarPenuh>{children}</LayarPenuh>;
}
