import ApmKioskPage from "@/components/antrean/apm/ApmKioskPage";
import { requireIzin } from "@/lib/auth/requireIzin";

export default async function ApmPage() {
  await requireIzin("antrean.anjungan:read", "/ehis-antrian");
  return <ApmKioskPage />;
}
