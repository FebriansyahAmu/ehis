import type { Metadata } from "next";
import PenggunaPage from "@/components/master/pengguna/PenggunaPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { masterNav } from "@/lib/navigation";

export const metadata: Metadata = { title: "Pengguna Sistem — Master" };

export default async function Page() {
  await requireNavMenu(masterNav, "/ehis-master/pengguna", "/ehis-master");
  return <PenggunaPage />;
}
