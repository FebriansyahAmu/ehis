import { sedangPraktik } from "@/lib/antrean/kapasitas";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";

export type SaringJadwal = "semua" | "hariIni" | "kosong" | "libur";

export function cocokSaring(j: JadwalDokterDTO, saring: SaringJadwal, hari: number): boolean {
  switch (saring) {
    case "semua":
      return true;
    case "hariIni":
      return sedangPraktik(j) && j.slots.some((s) => s.hari === hari);
    case "kosong":
      return j.slots.length === 0;
    case "libur":
      return !sedangPraktik(j);
  }
}

export function cariJadwal(
  jadwal: readonly JadwalDokterDTO[],
  { cari, saring, hari }: { cari: string; saring: SaringJadwal; hari: number },
): JadwalDokterDTO[] {
  const kata = cari.trim().toLowerCase();
  return jadwal
    .filter((j) => cocokSaring(j, saring, hari))
    .filter((j) => `${j.dokter.nama} ${j.poli.nama} ${j.poli.kode ?? ""}`.toLowerCase().includes(kata))
    .toSorted(
      (a, b) => a.poli.nama.localeCompare(b.poli.nama, "id") || a.dokter.nama.localeCompare(b.dokter.nama, "id"),
    );
}
