// Turunan kapasitas poli dari Master Jadwal Dokter (murni, diuji). Hanya dokter berstatus Aktif
// yang dihitung — dokter cuti/nonaktif tidak menerima antrean, sama dengan getJadwalDokterFor.

import type { Hari, JadwalDokter } from "@/lib/master/jadwalDokterStore";

export interface KapasitasPoli {
  poliKode: string;
  poliNama: string;
  /** Dokter aktif yang praktik pada lingkup hari yang dipilih. */
  dokter: number;
  /** Jumlah sesi praktik (dokter × hari). 0 = tidak buka. */
  sesi: number;
  kuotaJKN: number;
  kuotaNonJKN: number;
  jamMulai: string | null;
  jamSelesai: string | null;
}

/** Kapasitas per poli pada satu hari, atau sepekan bila `hari` null. Poli tutup tetap disertakan (sesi 0), di akhir. */
export function kapasitasPoli(jadwal: readonly JadwalDokter[], hari: Hari | null): KapasitasPoli[] {
  const map = new Map<string, KapasitasPoli>();
  for (const d of jadwal) {
    const c = map.get(d.poliKode) ?? {
      poliKode: d.poliKode, poliNama: d.poliNama, dokter: 0, sesi: 0, kuotaJKN: 0, kuotaNonJKN: 0, jamMulai: null, jamSelesai: null,
    };
    map.set(d.poliKode, c);
    if (d.status !== "Aktif") continue;
    const slots = hari ? d.slots.filter((s) => s.hari === hari) : d.slots;
    if (slots.length > 0) c.dokter += 1;
    for (const s of slots) {
      c.sesi += 1;
      c.kuotaJKN += s.kuotaJKN;
      c.kuotaNonJKN += s.kuotaNonJKN;
      if (c.jamMulai === null || s.jamMulai < c.jamMulai) c.jamMulai = s.jamMulai;
      if (c.jamSelesai === null || s.jamSelesai > c.jamSelesai) c.jamSelesai = s.jamSelesai;
    }
  }
  return [...map.values()].sort((a, b) => Number(b.sesi > 0) - Number(a.sesi > 0) || a.poliNama.localeCompare(b.poliNama, "id"));
}

/** Jadwal yang akan tertimpa bila ditarik ulang dari HFIS: diubah manual, atau statusnya bukan Aktif. */
export function akanTertimpa(jadwal: readonly JadwalDokter[]): JadwalDokter[] {
  return jadwal.filter((d) => d.sumber === "Manual" || d.status !== "Aktif");
}
