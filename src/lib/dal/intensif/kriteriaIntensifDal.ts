import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { IsiKriteria } from "@/lib/intensif/kriteria/kriteria";
import { JENIS_INTENSIF } from "@/lib/ruangan/jenisRuangan";

export type BarisKriteria = Prisma.KriteriaIntensifGetPayload<object>;

const ADA = { deletedAt: null } as const;

const keJson = ({ masuk, keluar }: IsiKriteria) => ({
  masuk: masuk as unknown as Prisma.InputJsonValue,
  keluar: keluar as unknown as Prisma.InputJsonValue,
});

export function daftar() {
  return db().kriteriaIntensif.findMany({ where: { ...ADA, status: { in: ["Draf", "Berlaku"] } } });
}

export async function daftarLama() {
  return db().$queryRaw<{
    id: string; jenis: string; versi: number; nomorSk: string; tanggalSk: Date; penyusun: string;
    berlakuAt: Date; berlakuOleh: string; digantikanAt: Date | null; jumlahMasuk: number; jumlahKeluar: number;
  }[]>`
    SELECT id::text, jenis_ruangan AS jenis, versi, nomor_sk AS "nomorSk", tanggal_sk AS "tanggalSk", penyusun,
           berlaku_at AS "berlakuAt", berlaku_oleh AS "berlakuOleh", digantikan_at AS "digantikanAt",
           jsonb_array_length(masuk) AS "jumlahMasuk", jsonb_array_length(keluar) AS "jumlahKeluar"
      FROM master.kriteria_intensif
     WHERE status = 'Digantikan'
     ORDER BY versi DESC`;
}

export function jumlahRuangan() {
  return db().location.groupBy({
    by: ["locationType"],
    where: { ...ADA, active: true, locationType: { in: [...JENIS_INTENSIF] } },
    _count: { _all: true },
  });
}

export function cari(id: string, tx?: Tx) {
  return db(tx).kriteriaIntensif.findFirst({ where: { id, ...ADA } });
}

export function cariStatus(jenisRuangan: string, status: "Berlaku" | "Draf", tx?: Tx) {
  return db(tx).kriteriaIntensif.findFirst({ where: { jenisRuangan, status, ...ADA } });
}

export function buat(jenisRuangan: string, isi: IsiKriteria, oleh: string) {
  return db().kriteriaIntensif.create({ data: { jenisRuangan, ...keJson(isi), dibuatOleh: oleh, diubahOleh: oleh } });
}

const drafVersi = (id: string, version: number) => ({ id, version, status: "Draf", ...ADA });

export async function ubahDraf(id: string, version: number, isi: IsiKriteria, oleh: string): Promise<boolean> {
  const { count } = await db().kriteriaIntensif.updateMany({
    where: drafVersi(id, version),
    data: { ...keJson(isi), diubahOleh: oleh, version: { increment: 1 } },
  });
  return count > 0;
}

export async function hapusDraf(id: string, version: number, oleh: string, pada: Date): Promise<boolean> {
  const { count } = await db().kriteriaIntensif.updateMany({
    where: drafVersi(id, version),
    data: { deletedAt: pada, diubahOleh: oleh, version: { increment: 1 } },
  });
  return count > 0;
}

export async function gantikan(jenisRuangan: string, pada: Date, tx: Tx): Promise<void> {
  await db(tx).kriteriaIntensif.updateMany({ where: { jenisRuangan, status: "Berlaku" }, data: { status: "Digantikan", digantikanAt: pada } });
}

export async function versiTerakhir(jenisRuangan: string, tx: Tx): Promise<number> {
  const { _max } = await db(tx).kriteriaIntensif.aggregate({ where: { jenisRuangan }, _max: { versi: true } });
  return _max.versi ?? 0;
}

export async function berlakukan(
  id: string,
  version: number,
  data: { versi: number; nomorSk: string; tanggalSk: Date; penyusun: string; berlakuAt: Date; berlakuOleh: string },
  tx: Tx,
): Promise<boolean> {
  const { count } = await db(tx).kriteriaIntensif.updateMany({
    where: drafVersi(id, version),
    data: { ...data, status: "Berlaku", version: { increment: 1 } },
  });
  return count > 0;
}
