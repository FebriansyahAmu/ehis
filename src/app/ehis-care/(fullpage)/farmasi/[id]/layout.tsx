import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireCareService } from "@/lib/auth/requireCareService";

export default async function FarmasiDetailLayout({ children }: { children: React.ReactNode }) {
  await requireCareService("/ehis-care/farmasi");
  return <LayarPenuh>{children}</LayarPenuh>;
}
