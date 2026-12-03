import type { Metadata } from "next";
import DaftarKlaimPage from "@/components/eklaim/daftar/DaftarKlaimPage";

export const metadata: Metadata = { title: "E-Klaim · Klaim JKN" };

// `?tab=kandidat|klaim` = tab aktif · `?kelompok=tindakan|idrg|inacbg|final|terkirim` = saringan tahap di tab
// Klaim · `?klaim=<id>` = buka ringkasan klaim · `?pasien=<No. RM>` = isi pencarian (tautan dari header rekam
// medis) · `?kunjungan=<id>` = saring ke satu kunjungan (tautan dari gerbang pulang RI). Nilai tak dikenal
// diabaikan.
type Param = string | string[] | undefined;
const satu = (v: Param) => (typeof v === "string" ? v : undefined);

export default async function EhisEklaimKlaimPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: Param; kelompok?: Param; klaim?: Param; pasien?: Param; kunjungan?: Param }>;
}) {
  const sp = await searchParams;
  return (
    <DaftarKlaimPage
      tabAwal={satu(sp.tab)}
      kelompokAwal={satu(sp.kelompok)}
      klaimAwal={satu(sp.klaim)}
      pasienAwal={satu(sp.pasien)}
      kunjunganAwal={satu(sp.kunjungan)}
    />
  );
}
