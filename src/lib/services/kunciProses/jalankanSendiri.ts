import { randomUUID } from "node:crypto";
import * as kunciDal from "@/lib/dal/kunciProses/kunciProsesDal";
import { Errors } from "@/lib/errors/appError";

const MASA_KUNCI_DETIK = 120;

export async function jalankanSendiri<T>(kunci: string, pesanSibuk: string, kerja: () => Promise<T>): Promise<T> {
  const pemegang = randomUUID();
  if (!(await kunciDal.ambil(kunci, pemegang, MASA_KUNCI_DETIK))) throw Errors.conflict(pesanSibuk);
  try {
    return await kerja();
  } finally {
    await kunciDal.lepas(kunci, pemegang).catch((e: Error) => console.error("[kunci-proses] gagal melepas kunci:", e.message));
  }
}
