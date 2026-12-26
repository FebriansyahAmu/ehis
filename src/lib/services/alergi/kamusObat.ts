import { susunKamus, type KamusObat, type ObatBernama } from "@/lib/alergi/kenaliAlergen";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/alergi/kamusObatDal";

const BERLAKU_MS = 60_000;

function toZat(zat: unknown): ObatBernama["zat"] {
  if (!Array.isArray(zat)) return [];
  return zat.flatMap((z: { kode?: unknown; display?: unknown } | null) =>
    typeof z?.kode === "string" && z.kode ? [{ kode: z.kode, nama: typeof z.display === "string" ? z.display : "" }] : []);
}

export function makeKamusObat({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  let ingatan: { sampai: number; kamus: Promise<KamusObat> } | null = null;

  return function muat(): Promise<KamusObat> {
    const kini = clock.now().getTime();
    if (ingatan && ingatan.sampai > kini) return ingatan.kamus;
    const kamus = dal.listObatBernama().then((baris) => susunKamus(baris.map(({ zat, ...nama }) => ({ ...nama, zat: toZat(zat) }))));
    ingatan = { sampai: kini + BERLAKU_MS, kamus };
    kamus.catch(() => {
      ingatan = null;
    });
    return kamus;
  };
}

export const muatKamusObat = makeKamusObat();
