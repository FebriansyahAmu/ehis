import type { Metadata } from "next";
import { ReferensiPage } from "@/components/antrean/referensi/ReferensiPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { antrianNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Referensi — Antrean" };

export default async function Page() {
  await requireNavMenu(antrianNav, "/ehis-antrian/referensi", "/ehis-antrian");
  return <ReferensiPage />;
}
