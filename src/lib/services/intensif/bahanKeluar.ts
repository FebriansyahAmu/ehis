import * as kriteriaDal from "@/lib/dal/intensif/kriteriaIntensifDal";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import { listAsalIgd } from "@/lib/dal/intensif/rawatDal";
import * as rekonsiliasiDal from "@/lib/dal/rekonsiliasi/rekonsiliasiDal";
import * as terapiDal from "@/lib/dal/terapi/terapiDal";
import * as ventilasiDal from "@/lib/dal/ventilasi/ventilasiDal";
import type { Tx } from "@/lib/db/prisma";
import type { JenisAlat, KeadaanKeluar } from "@/lib/intensif/keluar";
import { keputusanKeluar } from "@/lib/intensif/keputusan";
import { masukJenis } from "@/lib/intensif/masuk";
import { penilaianBerlaku } from "@/lib/intensif/penilaianBerlaku";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import { belumBerhentiOtomatis, resepBerjalan } from "@/lib/services/resep/resepBerjalan";
import type { TerapiLike } from "@/lib/terapi/aturanTerapi";
import { namaTerapi, terapiBerjalan } from "@/lib/terapi/namaTerapi";
import { rangkaiRawat } from "./rawatIntensif";

export type Kunjungan = NonNullable<Awaited<ReturnType<typeof penilaianDal.kunjungan>>>;
type Resep = Awaited<ReturnType<typeof resepBerjalan>>["resep"][number];

export interface ObatBerjalan {
  resepId: string;
  diresepkanAt: Date;
  obat: Resep["items"][number];
}

export interface AlatBerjalan {
  jenis: JenisAlat;
  id: string;
  nama: string;
  sejakAt: Date;
}

export interface BahanKeluar {
  masukAt: Date;
  kriteriaBerlaku: boolean;
  penilaian: penilaianDal.BarisPenilaian | null;
  obat: ObatBerjalan[];
  alat: AlatBerjalan[];
  keputusan: rekonsiliasiDal.RekonsiliasiEntity[];
  dilanjutkan: ReadonlySet<string>;
}

async function alatBerjalan(kunjunganIds: readonly string[], tx?: Tx): Promise<AlatBerjalan[]> {
  const terapi = await terapiDal.list(kunjunganIds, tx);
  const ventilasi = await ventilasiDal.list(kunjunganIds, tx);
  return [
    ...ventilasi.filter((v) => v.selesaiAt === null).map(({ id, jenis, mulaiAt }): AlatBerjalan => ({
      jenis: "Ventilator", id, nama: jenis === "Invasif" ? "Ventilator invasif" : "Ventilator noninvasif", sejakAt: mulaiAt,
    })),
    ...terapi.filter((t) => terapiBerjalan(t as unknown as TerapiLike)).map((t): AlatBerjalan => ({
      jenis: "Terapi", id: t.id, nama: namaTerapi(t as unknown as TerapiLike), sejakAt: t.instruksiAt,
    })),
  ];
}

export async function muatBahanKeluar(kunjungan: Kunjungan, jenis: JenisIntensif, kini: Date, tx?: Tx): Promise<BahanKeluar> {
  const { kunjunganIds, rawat } = rangkaiRawat(kunjungan, await listAsalIgd([kunjungan.id], tx));
  const saatMasuk = masukJenis(rawat, jenis);
  const [penilaian, kriteria, { resep }, alat, rekonsiliasi] = await Promise.all([
    penilaianDal.daftar(kunjunganIds, tx),
    kriteriaDal.cariStatus(jenis, "Berlaku", tx),
    resepBerjalan(kunjungan.id, belumBerhentiOtomatis(kini), tx),
    alatBerjalan(kunjunganIds, tx),
    rekonsiliasiDal.list(kunjungan.id, tx),
  ]);
  const keputusan = rekonsiliasi.filter((r) => r.createdAt >= saatMasuk.pada && keputusanKeluar(r));
  return {
    masukAt: saatMasuk.pada,
    kriteriaBerlaku: kriteria !== null,
    penilaian: penilaianBerlaku(penilaian, saatMasuk, jenis).keluar,
    obat: resep.flatMap((r) => r.items.map((obat): ObatBerjalan => ({ resepId: r.id, diresepkanAt: r.createdAt, obat }))),
    alat,
    keputusan,
    dilanjutkan: new Set(keputusan[0]?.obatList.flatMap((o) => (o.keputusan === "Lanjut" && o.acuanId ? [o.acuanId] : []))),
  };
}

export const keKeadaan = (
  { kriteriaBerlaku, penilaian, obat, alat, dilanjutkan, keputusan: [terakhir] }: BahanKeluar, pindah: { lembarDiisiAt: Date | string | null } | null,
): KeadaanKeluar => ({
  kriteriaBerlaku,
  penilaian,
  obat: obat.map(({ obat: { id, namaObat } }) => ({ nama: namaObat, dilanjutkan: dilanjutkan.has(id) })),
  alat: alat.map(({ id, nama }) => ({ nama, dilanjutkan: dilanjutkan.has(id) })),
  diputuskanAt: terakhir?.createdAt ?? null,
  pindah: pindah && { lembarDiisiAt: pindah.lembarDiisiAt === null ? null : new Date(pindah.lembarDiisiAt) },
});
