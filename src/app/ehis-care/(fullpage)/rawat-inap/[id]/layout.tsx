import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireCareService } from "@/lib/auth/requireCareService";

export default async function RIPatientFullpageLayout({ children }: { children: React.ReactNode }) {
  await requireCareService("/ehis-care/rawat-inap");
  return <LayarPenuh>{children}</LayarPenuh>;
}
