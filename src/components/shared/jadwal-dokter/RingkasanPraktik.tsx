import { UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { namaHari } from "@/lib/antrean/aturan/hari";
import { kapasitasPoli } from "@/lib/antrean/kapasitas";
import { cocokSaring } from "@/lib/master/jadwalDokter/pekan";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { HARI_BELUM_DIKETAHUI } from "./useHariIni";

export function RingkasanPraktik({ jadwal, hari }: { jadwal: readonly JadwalDokterDTO[]; hari: number }) {
  const praktik = new Set(jadwal.filter((j) => cocokSaring(j, "hariIni", hari)).map((j) => j.dokter.id)).size;
  const poli = kapasitasPoli(jadwal, hari);
  const jumlah = (kunci: "kuotaJkn" | "kuotaNonJkn") => poli.reduce((n, p) => n + p[kunci], 0);

  return (
    <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4">
      <UbinAngka
        label="Praktik hari ini"
        nilai={`${praktik} dokter`}
        ket={namaHari(hari)}
        nada={praktik === 0 && hari !== HARI_BELUM_DIKETAHUI ? "amber" : undefined}
      />
      <UbinAngka
        label="Poli buka hari ini"
        nilai={poli.filter((p) => p.sesi > 0).length}
        ket={`dari ${poli.length} poli berjadwal`}
      />
      <UbinAngka label="Kuota JKN hari ini" nilai={jumlah("kuotaJkn")} />
      <UbinAngka label="Kuota non-JKN hari ini" nilai={jumlah("kuotaNonJkn")} />
    </dl>
  );
}
