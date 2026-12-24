import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as percobaanDal from "@/lib/dal/antrean/percobaanDal";
import { Errors } from "@/lib/errors/appError";

const MENIT = 60_000;
const PER_AKUN = { limit: 120, jendelaMs: 10 * MENIT };
const PER_IDENTITAS = { limit: 8, jendelaMs: 15 * MENIT };
const PER_NAMA = { limit: 20, jendelaMs: 15 * MENIT };
const JENDELA_TERPANJANG = Math.max(PER_AKUN.jendelaMs, PER_IDENTITAS.jendelaMs, PER_NAMA.jendelaMs);

const LOKET_ADMISI = "loket admisi";
const LOKET_FARMASI = "loket farmasi";

export function makeBatasAnjungan({ clock = systemClock }: { clock?: Clock } = {}) {
  async function batasi(kunci: string, { limit, jendelaMs }: typeof PER_AKUN, bantuan: string): Promise<void> {
    const kini = clock.now();
    const { jumlah, mulai } = await percobaanDal.tambah(kunci, kini, jendelaMs);
    if (jumlah === 1) await percobaanDal.hapusSebelum(new Date(kini.getTime() - JENDELA_TERPANJANG));
    if (jumlah <= limit) return;
    const retryAfterSec = Math.max(1, Math.ceil((mulai.getTime() + jendelaMs - kini.getTime()) / 1000));
    throw Errors.rateLimited(`Terlalu banyak percobaan. Silakan ke ${bantuan} atau coba lagi nanti`, { retryAfterSec });
  }

  return {
    batasiAkun: (actor: Actor) => batasi(`anjungan:akun:${actor.userId}`, PER_AKUN, LOKET_ADMISI),
    batasiIdentitas: (hash: string) => batasi(`anjungan:identitas:${hash}`, PER_IDENTITAS, LOKET_ADMISI),
    batasiAkunFarmasi: (actor: Actor) => batasi(`anjungan-farmasi:akun:${actor.userId}`, PER_AKUN, LOKET_FARMASI),
    batasiIdentitasFarmasi: (hash: string) =>
      batasi(`anjungan-farmasi:identitas:${hash}`, PER_IDENTITAS, LOKET_FARMASI),
    batasiNama: (hash: string) => batasi(`anjungan-farmasi:nama:${hash}`, PER_NAMA, LOKET_FARMASI),
  };
}

export const { batasiAkun, batasiIdentitas, batasiAkunFarmasi, batasiIdentitasFarmasi, batasiNama } = makeBatasAnjungan();
