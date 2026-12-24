import type { Actor } from "@/lib/auth/actor";
import { consumeWindow } from "@/lib/bpjs/server/rateLimit";
import { Errors } from "@/lib/errors/appError";

const MENIT = 60_000;
const PER_AKUN = { limit: 120, jendelaMs: 10 * MENIT };
const PER_IDENTITAS = { limit: 8, jendelaMs: 15 * MENIT };
const PER_NAMA = { limit: 20, jendelaMs: 15 * MENIT };

function batasi(kunci: string, { limit, jendelaMs }: typeof PER_AKUN, bantuan: string): void {
  const { ok, retryAfterSec } = consumeWindow(kunci, limit, jendelaMs);
  if (!ok) {
    throw Errors.rateLimited(`Terlalu banyak percobaan. Silakan ke ${bantuan} atau coba lagi nanti`, { retryAfterSec });
  }
}

const LOKET_ADMISI = "loket admisi";
const LOKET_FARMASI = "loket farmasi";

export const batasiAkun = (actor: Actor): void => batasi(`anjungan:akun:${actor.userId}`, PER_AKUN, LOKET_ADMISI);
export const batasiIdentitas = (hash: string): void =>
  batasi(`anjungan:identitas:${hash}`, PER_IDENTITAS, LOKET_ADMISI);

export const batasiAkunFarmasi = (actor: Actor): void =>
  batasi(`anjungan-farmasi:akun:${actor.userId}`, PER_AKUN, LOKET_FARMASI);
export const batasiNama = (hash: string): void => batasi(`anjungan-farmasi:nama:${hash}`, PER_NAMA, LOKET_FARMASI);
