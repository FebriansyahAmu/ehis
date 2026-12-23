import type { JadwalDokterDTO, JadwalSlotDTO } from "@/lib/schemas/master/jadwalDokter";

export const slotUji = (hari: number, jamMulai: string, jamSelesai: string): JadwalSlotDTO => ({
  id: `s-${hari}-${jamMulai}`,
  hari,
  jamMulai,
  jamSelesai,
  kuotaJkn: 20,
  kuotaNonJkn: 10,
  menitPerPasien: 10,
});

export function jadwalUji(
  dokter: string,
  kode: string,
  slots: JadwalSlotDTO[],
  lain: Partial<JadwalDokterDTO> = {},
): JadwalDokterDTO {
  return {
    id: `${dokter}-${kode}`,
    dokter: { id: dokter, nama: dokter, aktif: true },
    poli: { locationId: `ruang-${kode}`, nama: kode, kode, terimaAntrean: true },
    status: "Aktif",
    sumber: "Manual",
    syncedAt: null,
    slots,
    version: 0,
    ...lain,
  };
}
