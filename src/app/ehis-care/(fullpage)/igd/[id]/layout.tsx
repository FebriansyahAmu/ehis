import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireCareService } from "@/lib/auth/requireCareService";

export default async function IGDPatientFullpageLayout({ children }: { children: React.ReactNode }) {
  await requireCareService("/ehis-care/igd");
  return <LayarPenuh>{children}</LayarPenuh>;
}
