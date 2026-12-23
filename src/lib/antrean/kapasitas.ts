import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";

export interface KapasitasPoli {
  locationId: string;
  kode: string | null;
  nama: string;
  dokter: number;
  sesi: number;
  kuotaJkn: number;
  kuotaNonJkn: number;
  jamMulai: string | null;
  jamSelesai: string | null;
}

export const sedangPraktik = (j: JadwalDokterDTO): boolean => j.status === "Aktif" && j.dokter.aktif;

export function kapasitasPoli(jadwal: readonly JadwalDokterDTO[], hari: number | null): KapasitasPoli[] {
  const perPoli = new Map<string, KapasitasPoli>();
  for (const j of jadwal) {
    const { locationId, kode, nama } = j.poli;
    const k = perPoli.get(locationId) ?? {
      locationId, kode, nama, dokter: 0, sesi: 0, kuotaJkn: 0, kuotaNonJkn: 0, jamMulai: null, jamSelesai: null,
    };
    perPoli.set(locationId, k);
    if (!sedangPraktik(j)) continue;
    const slots = hari === null ? j.slots : j.slots.filter((s) => s.hari === hari);
    if (slots.length > 0) k.dokter += 1;
    for (const s of slots) {
      k.sesi += 1;
      k.kuotaJkn += s.kuotaJkn;
      k.kuotaNonJkn += s.kuotaNonJkn;
      if (k.jamMulai === null || s.jamMulai < k.jamMulai) k.jamMulai = s.jamMulai;
      if (k.jamSelesai === null || s.jamSelesai > k.jamSelesai) k.jamSelesai = s.jamSelesai;
    }
  }
  return [...perPoli.values()].sort(
    (a, b) => Number(b.sesi > 0) - Number(a.sesi > 0) || a.nama.localeCompare(b.nama, "id"),
  );
}
