import type { Metadata } from "next";
import DaftarKlaimPage from "@/components/eklaim/daftar/DaftarKlaimPage";
import { rsDayKey } from "@/lib/time/rsTime";

export const metadata: Metadata = { title: "E-Klaim · Klaim JKN" };

// `?tab=kandidat|klaim` = tab aktif · `?kelompok=tindakan|idrg|inacbg|final|terkirim` = saringan tahap di tab
// Klaim · `?klaim=<id>` = buka ringkasan klaim · `?pasien=<No. RM>` = isi pencarian (tautan dari header rekam
// medis) · `?kunjungan=<id>` = saring ke satu kunjungan (tautan dari gerbang pulang RI) · `?bulan=YYYY-MM|semua`
// = periode layanan (bulan tanggal pulang; bawaan = bulan yang sedang diajukan menurut kalender RS). Nilai tak
// dikenal diabaikan.
type Param = string | string[] | undefined;
const satu = (v: Param) => (typeof v === "string" ? v : undefined);

export default async function EhisEklaimKlaimPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: Param; kelompok?: Param; klaim?: Param; pasien?: Param; kunjungan?: Param; bulan?: Param }>;
}) {
  const sp = await searchParams;
  return (
    <DaftarKlaimPage
      tabAwal={satu(sp.tab)}
      kelompokAwal={satu(sp.kelompok)}
      klaimAwal={satu(sp.klaim)}
      pasienAwal={satu(sp.pasien)}
      kunjunganAwal={satu(sp.kunjungan)}
      bulanAwal={satu(sp.bulan)}
      hariIni={rsDayKey(new Date())}
    />
  );
}
