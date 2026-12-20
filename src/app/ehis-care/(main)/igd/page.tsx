import type { Metadata } from "next";

import IGDPageView from "@/components/igd/IGDPageView";
import { requireCareService } from "@/lib/auth/requireCareService";

export const metadata: Metadata = { title: "IGD" };

export default async function IGDPage() {
  await requireCareService("/ehis-care/igd");
  return <IGDPageView />;
}
