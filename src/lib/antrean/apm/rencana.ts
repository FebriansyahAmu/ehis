import type { IdentitasPasienInput, JadwalAnjunganDTO, SlotAnjunganDTO } from "@/lib/schemas/antrean/anjungan";
import type { CaraBayar } from "@/lib/schemas/antrean/nilai";

const PANJANG_NIK = 16;
const PANJANG_KARTU = 13;
const PANJANG_RM = { min: 6, maks: 12 };

export interface Rencana {
  caraBayar: CaraBayar;
  slotId: string | null;
}

export interface Pilihan {
  poli: JadwalAnjunganDTO;
  slot: SlotAnjunganDTO;
}

export function identitasDari(nomor: string, tanggalLahir: string): IdentitasPasienInput | null {
  if (nomor.length === PANJANG_NIK) return { jenis: "nik", nomor, tanggalLahir };
  if (nomor.length === PANJANG_KARTU) return { jenis: "kartu", nomor, tanggalLahir };
  const bisaRm = nomor.length >= PANJANG_RM.min && nomor.length <= PANJANG_RM.maks;
  return bisaRm ? { jenis: "noRm", nomor, tanggalLahir } : null;
}

export const sisaSlot = (slot: SlotAnjunganDTO, caraBayar: CaraBayar): number =>
  caraBayar === "BPJS" ? slot.sisaJkn : slot.sisaNonJkn;

export const sisaPoli = (poli: JadwalAnjunganDTO, caraBayar: CaraBayar): number =>
  poli.slots.reduce((jumlah, slot) => jumlah + sisaSlot(slot, caraBayar), 0);

export const slotTersedia = (poli: JadwalAnjunganDTO | undefined, caraBayar: CaraBayar): SlotAnjunganDTO[] =>
  poli?.slots.filter((slot) => sisaSlot(slot, caraBayar) > 0) ?? [];

export const poliBuka = (jadwal: readonly JadwalAnjunganDTO[]): JadwalAnjunganDTO[] =>
  jadwal.filter((poli) => poli.slots.length > 0);

export function cariPilihan(jadwal: readonly JadwalAnjunganDTO[], slotId: string | null): Pilihan | null {
  for (const poli of jadwal) {
    const slot = poli.slots.find((s) => s.slotId === slotId);
    if (slot) return { poli, slot };
  }
  return null;
}
