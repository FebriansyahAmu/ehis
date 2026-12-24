import { db } from "@/lib/db/prisma";

export interface Percobaan {
  jumlah: number;
  mulai: Date;
}

export async function tambah(kunci: string, kini: Date, jendelaMs: number): Promise<Percobaan> {
  const batasLama = new Date(kini.getTime() - jendelaMs);
  const [baris] = await db().$queryRaw<Percobaan[]>`
    INSERT INTO antrean.percobaan AS p (kunci, mulai, jumlah)
    VALUES (${kunci}, ${kini}::timestamptz, 1)
    ON CONFLICT (kunci) DO UPDATE SET
      mulai = CASE WHEN p.mulai <= ${batasLama}::timestamptz THEN EXCLUDED.mulai ELSE p.mulai END,
      jumlah = CASE WHEN p.mulai <= ${batasLama}::timestamptz THEN 1 ELSE p.jumlah + 1 END
    RETURNING p.jumlah, p.mulai
  `;
  return baris;
}

export async function hapusSebelum(waktu: Date): Promise<void> {
  await db().antreanPercobaan.deleteMany({ where: { mulai: { lt: waktu } } });
}
