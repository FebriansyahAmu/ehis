import { Errors } from "@/lib/errors/appError";

export const melanggarUnik = (e: unknown): boolean =>
  typeof e === "object" && e !== null && "code" in e && e.code === "P2002";

export async function tolakKembar<T>(aksi: Promise<T>, pesan: string, details?: unknown): Promise<T> {
  try {
    return await aksi;
  } catch (e) {
    throw melanggarUnik(e) ? Errors.conflict(pesan, details) : e;
  }
}

export async function simpanSekali<T>(simpan: () => Promise<T>, yangTersimpan: () => Promise<T | null>): Promise<T> {
  try {
    return await simpan();
  } catch (e) {
    const tersimpan = melanggarUnik(e) ? await yangTersimpan() : null;
    if (!tersimpan) throw e;
    return tersimpan;
  }
}
