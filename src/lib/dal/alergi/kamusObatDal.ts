import { db } from "@/lib/db/prisma";

interface BarisKamus {
  generik: string;
  dagang: string;
  zat: unknown;
}

export function listObatBernama(): Promise<BarisKamus[]> {
  return db().$queryRaw<BarisKamus[]>`
    SELECT nama_generik AS generik, nama_dagang AS dagang, kfa->'zatAktif' AS zat
    FROM master.obat
    WHERE deleted_at IS NULL`;
}
