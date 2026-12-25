import { ApiError } from "@/lib/api/client";
import { ditolakServer, kirimSekali } from "./kirimSekali";

export async function kirimPasti<T, H>(
  kunci: string,
  isi: T,
  kirim: (isi: T, idPermintaan: string) => Promise<H>,
  pembeda: unknown = isi,
): Promise<H> {
  try {
    return await kirimSekali(kunci, isi, kirim, pembeda);
  } catch (e) {
    if (ditolakServer(e)) throw e;
    return kirimSekali(kunci, isi, kirim, pembeda);
  }
}

export const pesanKirim = (e: unknown): string =>
  e instanceof ApiError && ditolakServer(e)
    ? e.message
    : "Server belum menjawab. Isian tetap ada, simpan sekali lagi. Datanya tidak akan tercatat dua kali.";

export const perluMuatUlang = (e: unknown): boolean => !ditolakServer(e) || (e instanceof ApiError && e.status === 409);
