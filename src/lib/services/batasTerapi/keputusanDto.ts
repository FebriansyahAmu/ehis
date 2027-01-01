import type { Aksi } from "@/lib/batas-terapi/berlaku";
import type { Dasar, KodeInformasi } from "@/lib/batas-terapi/dasar";
import { bacaIsianLama } from "@/lib/batas-terapi/isianLama";
import type { StatusResusitasi } from "@/lib/batas-terapi/status";
import type { TerapiDibatasi } from "@/lib/batas-terapi/terapi";
import type { BarisBatasTerapi } from "@/lib/dal/batasTerapi/batasTerapiDal";
import type { DokterTercatat, KeputusanBatasDTO } from "@/lib/schemas/batasTerapi/batasTerapi";

const LABEL_UNIT: Record<string, string> = { IGD: "IGD", RawatInap: "Rawat inap", RawatJalan: "Rawat jalan" };

export function keKeputusanDTO(b: BarisBatasTerapi, kunjunganIds: readonly string[]): KeputusanBatasDTO {
  return {
    id: b.id,
    aksi: b.aksi as Aksi,
    status: b.status as StatusResusitasi,
    dasar: b.dasar as Dasar | null,
    alasan: b.alasan,
    waliNama: b.waliNama,
    waliHubungan: b.waliHubungan,
    waliKontak: b.waliKontak,
    informasi: b.informasi as KodeInformasi[],
    perawatan: b.perawatan,
    terapi: b.terapi as TerapiDibatasi,
    tim: b.tim as unknown as DokterTercatat[],
    konsultan: b.konsultan as unknown as DokterTercatat[],
    konsultasiPada: b.konsultasiPada?.toISOString().slice(0, 10) ?? null,
    nomorSk: b.nomorSk,
    saksi: b.saksi,
    catatan: b.catatan,
    isianLama: bacaIsianLama(b.isianLama),
    tempat: b.ruanganNama ?? LABEL_UNIT[b.kunjungan.unit] ?? b.kunjungan.unit,
    perawatanIni: kunjunganIds.includes(b.kunjunganId),
    dokter: b.dokter,
    petugas: b.petugas,
    pada: b.createdAt.toISOString(),
  };
}
