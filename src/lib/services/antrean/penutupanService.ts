import { hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import { transaction } from "@/lib/db/prisma";
import { isAppError } from "@/lib/errors/appError";
import { PELAKU_SISTEM } from "./pelaku";
import { tidakHadirService } from "./tidakHadirService";

const PER_HALAMAN = 100;

export interface HasilPenutupan {
  ditutup: number;
  ditahan: number;
}

interface Deps {
  clock?: Clock;
  tandai?: typeof tidakHadirService.tandai;
}

export function makePenutupanService(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const tandai = deps.tandai ?? tidakHadirService.tandai;

  async function tutup(id: string): Promise<boolean> {
    const antrean = await antreanDal.findById(id);
    if (!antrean) return false;
    try {
      await transaction((tx) => tandai(antrean, PELAKU_SISTEM, tx));
      return true;
    } catch (e) {
      if (!isAppError(e)) console.error(`[antrean-tutup] ${antrean.kodebooking} gagal:`, (e as Error).message);
      return false;
    }
  }

  async function tutupTertinggal(): Promise<HasilPenutupan> {
    const sebelum = tanggalDb(hariIni(clock.now()));
    const hasil: HasilPenutupan = { ditutup: 0, ditahan: 0 };
    let sesudah: string | undefined;
    do {
      const ids = await antreanDal.listTertinggal({ sebelum, sesudah, limit: PER_HALAMAN });
      for (const id of ids) hasil[(await tutup(id)) ? "ditutup" : "ditahan"] += 1;
      sesudah = ids.length === PER_HALAMAN ? ids.at(-1) : undefined;
    } while (sesudah);
    return hasil;
  }

  return { tutupTertinggal };
}

export const penutupanService = makePenutupanService();
