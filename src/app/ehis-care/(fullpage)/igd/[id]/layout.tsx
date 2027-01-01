import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireIzin } from "@/lib/auth/requireIzin";

export default async function IGDPatientFullpageLayout({ children }: { children: React.ReactNode }) {
  await requireIzin("clinical.rekammedis:read", "/ehis-care");
  return <LayarPenuh>{children}</LayarPenuh>;
}
