import type { Metadata } from "next";
import { WilayahPage } from "@/components/master/wilayah/WilayahPage";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { kodeWilayahSah } from "@/lib/master/wilayah/kode";
import { masterNav } from "@/lib/navigation";
import { rsProfilService } from "@/lib/services/master/rsProfilService";
import { wilayahService } from "@/lib/services/master/wilayahService";

export const metadata: Metadata = { title: "Wilayah Kemendagri · Master" };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireNavMenu(masterNav, "/ehis-master/wilayah", "/ehis-master");
  const [awal, profil] = await Promise.all([wilayahService.isi({}).catch(() => null), rsProfilService.get().catch(() => null)]);
  const kodeRs = profil?.alamat.kodeWilayah;
  return <WilayahPage awal={awal} kodeRs={kodeWilayahSah(kodeRs) ? kodeRs : null} />;
}
