import { randomUUID } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { secret } from "./jwt";

export const BUKTI_BERLAKU_MENIT = 10;
const ALG = "HS256";
const UNTUK = "petugas-kedua";

export interface IsiBukti {
  pegawaiId: string;
  aktor: string;
  tujuan: string;
}

export async function terbitkanBukti({ pegawaiId, aktor, tujuan }: IsiBukti, kini: Date): Promise<{ bukti: string; sampai: Date }> {
  const terbit = Math.floor(kini.getTime() / 1000);
  const habis = terbit + BUKTI_BERLAKU_MENIT * 60;
  const bukti = await new SignJWT({ aktor, tujuan })
    .setProtectedHeader({ alg: ALG })
    .setAudience(UNTUK)
    .setSubject(pegawaiId)
    .setJti(randomUUID())
    .setIssuedAt(terbit)
    .setExpirationTime(habis)
    .sign(secret());
  return { bukti, sampai: new Date(habis * 1000) };
}

export async function bacaBukti(bukti: string, kini: Date): Promise<(IsiBukti & { id: string }) | null> {
  try {
    const { payload } = await jwtVerify(bukti, secret(), { algorithms: [ALG], audience: UNTUK, currentDate: kini });
    const { sub, jti, aktor, tujuan } = payload;
    if (!sub || !jti || typeof aktor !== "string" || typeof tujuan !== "string") return null;
    return { id: jti, pegawaiId: sub, aktor, tujuan };
  } catch {
    return null;
  }
}
