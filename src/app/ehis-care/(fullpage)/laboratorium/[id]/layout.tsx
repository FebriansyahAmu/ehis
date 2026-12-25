import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireCareService } from "@/lib/auth/requireCareService";

export default async function LabDetailLayout({ children }: { children: React.ReactNode }) {
  await requireCareService("/ehis-care/laboratorium");
  return <LayarPenuh>{children}</LayarPenuh>;
}
