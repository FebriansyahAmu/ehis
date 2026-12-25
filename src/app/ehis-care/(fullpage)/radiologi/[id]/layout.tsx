import { LayarPenuh } from "@/components/layout/LayarPenuh";
import { requireCareService } from "@/lib/auth/requireCareService";

export default async function RadDetailLayout({ children }: { children: React.ReactNode }) {
  await requireCareService("/ehis-care/radiologi");
  return <LayarPenuh>{children}</LayarPenuh>;
}
