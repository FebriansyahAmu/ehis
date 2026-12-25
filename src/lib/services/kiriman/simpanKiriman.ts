import type { Actor } from "@/lib/auth/actor";
import { Errors } from "@/lib/errors/appError";

export async function simpanKiriman<T>(simpan: () => Promise<T>, tersimpan: () => Promise<T | null>): Promise<T> {
  const lama = await tersimpan();
  if (lama) return lama;
  try {
    return await simpan();
  } catch (e) {
    const menyusul = await tersimpan();
    if (menyusul) return menyusul;
    throw e;
  }
}

export async function kirimanMilik<T extends { authorUserId: string | null }>(
  permintaanId: string | undefined,
  actor: Actor,
  cari: (id: string) => Promise<T | null>,
): Promise<T | null> {
  const baris = permintaanId ? await cari(permintaanId) : null;
  return baris?.authorUserId === actor.userId ? baris : null;
}

export function tolakTerhapus<T extends { deletedAt?: Date | null }>(baris: T | null, nama: string): T | null {
  if (baris?.deletedAt) throw Errors.conflict(`${nama} ini sudah dihapus. Simpan sekali lagi bila tetap ingin dicatat.`);
  return baris;
}
