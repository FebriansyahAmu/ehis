import { verifyPassword } from "@/lib/crypto/password";
import type * as authDal from "@/lib/dal/authDal";

const PERCOBAAN_MAKS = 5;
const KUNCI_MENIT = 15;

type Akun = Pick<authDal.AuthUserEntity, "id" | "passwordHash" | "status" | "lockedUntil" | "failedLoginCount">;
export type HasilSandi = "cocok" | "salah" | "terkunci" | "nonaktif";

export async function periksaSandi(
  akun: Akun, sandi: string, kini: Date, dal: Pick<typeof authDal, "incFailedLogin">,
): Promise<HasilSandi> {
  if (akun.lockedUntil && akun.lockedUntil > kini) return "terkunci";
  if (akun.status !== "Active") return "nonaktif";
  if (verifyPassword(sandi, akun.passwordHash)) return "cocok";
  const terkunci = akun.failedLoginCount + 1 >= PERCOBAAN_MAKS;
  await dal.incFailedLogin(akun.id, terkunci ? new Date(kini.getTime() + KUNCI_MENIT * 60_000) : null);
  return "salah";
}
