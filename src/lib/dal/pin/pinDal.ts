import { db, type Tx } from "@/lib/db/prisma";

export interface BatasPin {
  kunciTiap: number;
  terkunciSampai: Date;
}

export type AkunPin = NonNullable<Awaited<ReturnType<typeof findAkun>>>;

export function findAkun(cari: { id: string } | { pegawaiId: string }, tx?: Tx) {
  return db(tx).user.findFirst({
    where: { ...cari, deletedAt: null },
    select: {
      id: true, status: true, passwordHash: true, lockedUntil: true, failedLoginCount: true, pinHash: true, pinDiaturAt: true,
      pegawai: { select: { tanggalLahir: true } },
    },
  });
}

export async function mulaiPercobaan(userId: string, kini: Date, { kunciTiap, terkunciSampai }: BatasPin, tx?: Tx): Promise<number | null> {
  const [baris] = await db(tx).$queryRaw<{ gagal: number }[]>`
    UPDATE auth.users
    SET pin_gagal = pin_gagal + 1,
      pin_terkunci_sampai = CASE WHEN (pin_gagal + 1) % ${kunciTiap}::integer = 0 THEN ${terkunciSampai}::timestamptz ELSE pin_terkunci_sampai END
    WHERE id = ${userId}::uuid AND (pin_terkunci_sampai IS NULL OR pin_terkunci_sampai <= ${kini}::timestamptz)
    RETURNING pin_gagal AS gagal`;
  return baris?.gagal ?? null;
}

export function percobaanBerhasil(userId: string, tx?: Tx) {
  return db(tx).user.update({ where: { id: userId }, data: { pinGagal: 0, pinTerkunciSampai: null }, select: { id: true } });
}

export function simpanPin(userId: string, pinHash: string, pinDiaturAt: Date, tx?: Tx) {
  return db(tx).user.update({
    where: { id: userId }, data: { pinHash, pinDiaturAt, pinGagal: 0, pinTerkunciSampai: null }, select: { id: true },
  });
}

export function hapusPin(userId: string, tx?: Tx) {
  return db(tx).user.update({
    where: { id: userId }, data: { pinHash: null, pinDiaturAt: null, pinGagal: 0, pinTerkunciSampai: null }, select: { id: true },
  });
}
