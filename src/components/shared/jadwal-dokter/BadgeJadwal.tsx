import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";

function penanda({ status, dokter, poli, slots }: JadwalDokterDTO): { teks: string; tone: BadgeTone }[] {
  const daftar: { teks: string; tone: BadgeTone }[] = [];
  if (status !== "Aktif") daftar.push({ teks: status, tone: status === "Cuti" ? "amber" : "slate" });
  if (!dokter.aktif) daftar.push({ teks: "Dokter tidak aktif di Master", tone: "slate" });
  if (slots.length === 0) daftar.push({ teks: "Belum ada jam", tone: "amber" });
  if (poli.kode === null) daftar.push({ teks: "Poli belum terdaftar di antrean", tone: "amber" });
  else if (!poli.terimaAntrean) daftar.push({ teks: "Poli tidak tampil di anjungan", tone: "slate" });
  return daftar;
}

export function BadgeJadwal({ jadwal }: { jadwal: JadwalDokterDTO }) {
  return penanda(jadwal).map(({ teks, tone }) => (
    <BadgeNada key={teks} tone={tone}>
      {teks}
    </BadgeNada>
  ));
}
