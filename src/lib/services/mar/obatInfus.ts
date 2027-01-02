import * as defaultDal from "@/lib/dal/mar/marDal";
import type { Tx } from "@/lib/db/prisma";
import { kunciDosis, waktuNyata } from "@/lib/mar/jadwalMar";
import { tambahHari } from "@/lib/sep/pulangSep";
import type { Dinas, Shift } from "@/lib/shift/jamShift";
import { parseClientDateTime, rsDayKey } from "@/lib/time/rsTime";

export interface ObatInfus {
  id: string;
  nama: string;
  pada: Date;
}

interface Rentang {
  mulaiAt: Date;
  akhirAt: Date;
}

function hariDinas({ mulaiAt, akhirAt }: Rentang): string[] {
  const akhir = tambahHari(rsDayKey(akhirAt), 1);
  const hari = [tambahHari(rsDayKey(mulaiAt), -1)];
  while (hari[hari.length - 1] < akhir) hari.push(tambahHari(hari[hari.length - 1], 1));
  return hari;
}

const dinasBaris = ({ tanggal, shift }: defaultDal.BarisInfus): Dinas => ({ tanggal, shift: shift as Shift });

export async function obatTanpaVolume(
  kunjunganIds: readonly string[], rentang: Rentang, tx?: Tx, dal: Pick<typeof defaultDal, "listInfus"> = defaultDal,
): Promise<ObatInfus[]> {
  const baris = await dal.listInfus(kunjunganIds, hariDinas(rentang), tx);
  const terakhir = new Map(baris.map((b) => [kunciDosis({ resepItemId: b.resepItemId, jadwal: b.jadwal, ...dinasBaris(b) }), b]));
  return [...terakhir.values()].flatMap((b) => {
    if (b.status !== "Diberikan" || !b.waktuPemberian || b.cairan.length > 0) return [];
    const pada = parseClientDateTime(waktuNyata(dinasBaris(b), b.waktuPemberian));
    return pada && pada >= rentang.mulaiAt && pada < rentang.akhirAt ? [{ id: b.id, nama: b.namaObat, pada }] : [];
  });
}
