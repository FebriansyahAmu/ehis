import { alergiObat } from "@/lib/alergi/cocokAlergi";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { findLocationNames } from "@/lib/dal/inventory/stockDal";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import type { ResepOrderFarmasiEntity } from "@/lib/dal/resep/resepDal";
import { petaTroli } from "@/lib/dal/resep/troliDal";
import { Errors } from "@/lib/errors/appError";
import { efekObat } from "@/lib/farmasi/klinis/riwayatEfek";
import { bagiFefo } from "@/lib/inventory/bagiBatch";
import { narkotikaPsikotropika } from "@/lib/obat/golongan";
import { keluarSaatSerah, keTroliSaatSerah, sudahTerganti } from "@/lib/resep/troli";
import type { AcuanObatDTO, FarmasiResepQuery, KondisiPasienDTO, ResepOrderFarmasiDTO } from "@/lib/schemas/resep/resep";
import { alergiPasienService, toAlergiPasienDTO } from "@/lib/services/alergi/alergiPasienService";
import { riwayatEfekService } from "@/lib/services/farmasi/riwayatEfekService";
import { fungsiGinjalService } from "@/lib/services/ginjal/fungsiGinjalService";
import { keluarObatService } from "@/lib/services/inventory/keluarObatService";
import { acuanObatService, type AcuanObat } from "@/lib/services/obat/acuanObatService";
import { rsDayKey, rsStartOfDay } from "@/lib/time/rsTime";
import { toResepFarmasiDTO, type PelengkapItem } from "./resepDto";

const TANPA_RINCIAN: Omit<PelengkapItem, "acuan"> = { alergi: [], efekSamping: [], stok: null, sudahDiganti: 0, sisaTroli: 0, saranBatch: [], batchStok: [] };

const toAcuanDTO = (acuan: AcuanObat | undefined): AcuanObatDTO | null =>
  acuan ? { satuan: acuan.satuan, formularium: acuan.formularium, lasa: acuan.lasa, mirip: acuan.mirip, dosisGinjal: acuan.dosisGinjal } : null;

async function muatKondisi({ kunjunganId, kunjungan: { ruanganId, patientId, pasien } }: ResepOrderFarmasiEntity): Promise<KondisiPasienDTO> {
  const [lokasi, tubuh] = await Promise.all([
    findLocationNames(ruanganId ? [ruanganId] : []),
    fungsiGinjalService.muat({ kunjunganId, patientId, tanggalLahir: pasien.tanggalLahir, gender: pasien.gender }),
  ]);
  return { ruangan: lokasi[0]?.nama ?? null, ...tubuh };
}

export function makeRincianFarmasiService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function daftar(query: FarmasiResepQuery, _actor: Actor): Promise<ResepOrderFarmasiDTO[]> {
    const kini = clock.now();
    const selesaiSejak = query.aktif ? rsStartOfDay(rsDayKey(kini)) ?? undefined : undefined;
    const resep = await dal.listForFarmasi({ depoKode: query.depoKode, status: query.status, noRM: query.noRM, selesaiSejak });
    const acuan = await acuanObatService.peta(resep.flatMap((o) => o.items.map((i) => i.kodeObat)));
    return resep.map((o) => toResepFarmasiDTO(o, { item: (i) => ({ ...TANPA_RINCIAN, acuan: toAcuanDTO(acuan.get(i.kodeObat)) }) }));
  }

  async function rincian(resepId: string, _actor: Actor): Promise<ResepOrderFarmasiDTO> {
    const resep = await dal.findByIdWithKunjungan(resepId);
    if (!resep) throw Errors.notFound("Order resep tidak ditemukan");
    const [acuan, alergi, efekSamping, troli, kondisi] = await Promise.all([
      acuanObatService.peta(resep.items.map((i) => i.kodeObat)),
      alergiPasienService.muat(resep.kunjungan.patientId),
      riwayatEfekService.obatDicurigai(resep.kunjungan.patientId),
      petaTroli(resep.items.map((i) => i.id)),
      muatKondisi(resep),
    ]);
    const stok = await keluarObatService.stokDepo(resep.depoKode, [...acuan.values()].map((a) => a.id));
    const hariIni = rsDayKey(clock.now());

    const item = (i: (typeof resep.items)[number]): PelengkapItem => {
      const milik = acuan.get(i.kodeObat);
      const pemakaian = troli.get(i.id) ?? { jumlah: i.jumlah, dipakai: 0, diganti: 0, kembali: 0 };
      const persediaan = milik && stok.get(milik.id);
      return {
        acuan: toAcuanDTO(milik),
        alergi: alergiObat({ nama: i.namaObat, zatAktif: milik?.zatAktif }, alergi.daftar)
          .map(({ alergi: { allergen }, dasar }) => ({ allergen, dasar })),
        efekSamping: efekObat({ nama: i.namaObat, zatAktif: milik?.zatAktif }, efekSamping),
        stok: persediaan?.jumlah ?? null,
        sudahDiganti: sudahTerganti(pemakaian),
        sisaTroli: keTroliSaatSerah(pemakaian),
        saranBatch: bagiFefo(persediaan?.batch ?? [], keluarSaatSerah(pemakaian), hariIni).bagian
          .map(({ batchNo, kedaluwarsa, jumlah }) => ({ batchNo, kedaluwarsa, jumlah })),
        batchStok: narkotikaPsikotropika(i.kategori) ? (persediaan?.tercatat ?? []).map(({ batchNo, kedaluwarsa }) => ({ batchNo, kedaluwarsa })) : [],
      };
    };
    return toResepFarmasiDTO(resep, { item, alergi: toAlergiPasienDTO(alergi), kondisi });
  }

  return { daftar, rincian };
}

export const rincianFarmasiService = makeRincianFarmasiService();
