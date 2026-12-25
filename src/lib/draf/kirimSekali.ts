import { ApiError } from "@/lib/api/client";
import { uuidBaru } from "@/lib/core/uuid";

interface Permintaan {
  id: string;
  sidik: string;
  pada: number;
  berlakuSampai: number;
}

const PALING_BANYAK = 20;
const JEDA_ULANG_MS = 10_000;
const terkirim = new Map<string, Permintaan>();

export const ditolakServer = (e: unknown): boolean => e instanceof ApiError && e.status >= 400 && e.status < 500;

function permintaanUntuk(kunci: string, sidik: string): Permintaan {
  const lama = terkirim.get(kunci);
  const masihBerlaku = lama?.sidik === sidik && Date.now() < lama.berlakuSampai;
  const permintaan = masihBerlaku ? lama : { id: uuidBaru(), sidik, pada: 0, berlakuSampai: Infinity };
  permintaan.pada = Date.now();
  terkirim.delete(kunci);
  terkirim.set(kunci, permintaan);
  for (const tertua of terkirim.keys()) {
    if (terkirim.size <= PALING_BANYAK) break;
    terkirim.delete(tertua);
  }
  return permintaan;
}

export function permintaanTertunda(kunci: string): Pick<Permintaan, "id" | "pada"> | null {
  const permintaan = terkirim.get(kunci);
  return permintaan?.berlakuSampai === Infinity ? permintaan : null;
}

export const lupakanPermintaan = (kunci: string): void => void terkirim.delete(kunci);

export async function kirimSekali<T, H>(
  kunci: string,
  isi: T,
  kirim: (isi: T, idPermintaan: string) => Promise<H>,
  pembeda: unknown = isi,
): Promise<H> {
  const permintaan = permintaanUntuk(kunci, JSON.stringify(pembeda));
  try {
    const hasil = await kirim(isi, permintaan.id);
    permintaan.berlakuSampai = Date.now() + JEDA_ULANG_MS;
    return hasil;
  } catch (e) {
    if (ditolakServer(e) && terkirim.get(kunci) === permintaan) terkirim.delete(kunci);
    throw e;
  }
}
