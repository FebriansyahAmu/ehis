import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireCareService } from "@/lib/auth/requireCareService";

export default async function RJPatientFullpageLayout({ children }: { children: React.ReactNode }) {
  await requireCareService("/ehis-care/rawat-jalan");
  return <LayarPenuh>{children}</LayarPenuh>;
}
