import { ApiError } from "@/lib/api/client";
import { uuidBaru } from "@/lib/core/uuid";

interface Permintaan {
  id: string;
  sidik: string;
  berlakuSampai: number;
}

const PALING_BANYAK = 20;
const JEDA_ULANG_MS = 10_000;
const terkirim = new Map<string, Permintaan>();

const ditolak = (e: unknown): boolean => e instanceof ApiError && e.status >= 400 && e.status < 500;

function permintaanUntuk(kunci: string, sidik: string): Permintaan {
  const lama = terkirim.get(kunci);
  const masihBerlaku = lama?.sidik === sidik && Date.now() < lama.berlakuSampai;
  const permintaan = masihBerlaku ? lama : { id: uuidBaru(), sidik, berlakuSampai: Infinity };
  terkirim.delete(kunci);
  terkirim.set(kunci, permintaan);
  for (const tertua of terkirim.keys()) {
    if (terkirim.size <= PALING_BANYAK) break;
    terkirim.delete(tertua);
  }
  return permintaan;
}

export function permintaanTertunda(kunci: string): string | null {
  const permintaan = terkirim.get(kunci);
  return permintaan?.berlakuSampai === Infinity ? permintaan.id : null;
}

export const lupakanPermintaan = (kunci: string): void => void terkirim.delete(kunci);

export async function kirimSekali<T, H>(kunci: string, isi: T, kirim: (isi: T, idPermintaan: string) => Promise<H>): Promise<H> {
  const permintaan = permintaanUntuk(kunci, JSON.stringify(isi));
  try {
    const hasil = await kirim(isi, permintaan.id);
    permintaan.berlakuSampai = Date.now() + JEDA_ULANG_MS;
    return hasil;
  } catch (e) {
    if (ditolak(e) && terkirim.get(kunci) === permintaan) terkirim.delete(kunci);
    throw e;
  }
}
