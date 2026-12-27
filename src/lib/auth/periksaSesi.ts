import type { AccessPayload } from "@/lib/auth/jwt";
import * as authDal from "@/lib/dal/authDal";

export const UMUR_KEADAAN_MS = 5_000;

type Keadaan = Awaited<ReturnType<typeof authDal.findKeadaan>>;
type Sesi = Pick<AccessPayload, "sub" | "tokenVersion">;
export type HasilPeriksa = "berlaku" | "berubah" | "berakhir";

function nilai(keadaan: Keadaan, tokenVersion: number): HasilPeriksa {
  if (keadaan?.status !== "Active") return "berakhir";
  return keadaan.tokenVersion === tokenVersion ? "berlaku" : "berubah";
}

export function makePeriksaSesi({ ambil = authDal.findKeadaan, kini = Date.now }: {
  ambil?: (userId: string) => Promise<Keadaan>;
  kini?: () => number;
} = {}) {
  const simpanan = new Map<string, { kapan: number; keadaan: Promise<Keadaan> }>();

  function muat(userId: string): Promise<Keadaan> {
    const keadaan = ambil(userId);
    simpanan.set(userId, { kapan: kini(), keadaan });
    keadaan.catch(() => {
      if (simpanan.get(userId)?.keadaan === keadaan) simpanan.delete(userId);
    });
    return keadaan;
  }

  function tersimpan(userId: string): Promise<Keadaan> | null {
    const ada = simpanan.get(userId);
    return ada && kini() - ada.kapan < UMUR_KEADAAN_MS ? ada.keadaan : null;
  }

  return async function periksaSesi({ sub, tokenVersion }: Sesi): Promise<HasilPeriksa> {
    const ingatan = tersimpan(sub);
    if (ingatan && nilai(await ingatan, tokenVersion) === "berlaku") return "berlaku";
    return nilai(await muat(sub), tokenVersion);
  };
}

export const periksaSesi = makePeriksaSesi();
