import { Errors } from "@/lib/errors/appError";

const melanggarUnik = (e: unknown): boolean =>
  typeof e === "object" && e !== null && "code" in e && e.code === "P2002";

export async function tolakKembar<T>(aksi: Promise<T>, pesan: string): Promise<T> {
  try {
    return await aksi;
  } catch (e) {
    throw melanggarUnik(e) ? Errors.conflict(pesan) : e;
  }
}
