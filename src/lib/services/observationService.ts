import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as defaultDal from "@/lib/dal/observationDal";
import type { ObservationEntity } from "@/lib/dal/observationDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { usiaTahun } from "@/lib/pasien/usia";
import {
  keVital, type AcuanVital, type DaftarObservasiQuery, type KoreksiObservasiInput, type ObservationDTO, type ObservationInput, type RingkasVitalDTO,
} from "@/lib/schemas/observation";
import { resolveActorNama } from "@/lib/services/actorName";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import { parseClientDateTime, rsDayKey } from "@/lib/time/rsTime";
import { galatTandaVital, kelompokUmur } from "@/lib/vital/batas";
import { susunTerkini } from "@/lib/vital/terkini";
import { berwaktu, keObservasiDTO } from "./vital/barisVital";

const TOLERANSI_MS = 5 * 60_000;
const SUDAH_DITARIK = "Catatan ini sudah dikoreksi atau dibatalkan. Muat ulang untuk melihat yang terbaru.";

function waktuUkur(raw: string | undefined, kini: Date): Date {
  if (!raw) return kini;
  const waktu = parseClientDateTime(raw);
  if (!waktu) throw galatIsian({ waktuObservasi: "Jam pengukuran tidak valid" });
  if (waktu.getTime() > kini.getTime() + TOLERANSI_MS) throw galatIsian({ waktuObservasi: "Jam pengukuran belum lewat" });
  return waktu;
}

const lahir = (tanggal: Date | null): string | null => tanggal && tanggal.toISOString().slice(0, 10);

function acuanPada(tanggalLahir: Date | null, waktu: Date): AcuanVital {
  const hari = rsDayKey(waktu);
  return { kelompok: kelompokUmur(lahir(tanggalLahir), hari), umurTahun: usiaTahun(lahir(tanggalLahir), hari) };
}

export function makeObservationService({ clock = systemClock, dal = defaultDal }: { clock?: Clock; dal?: typeof defaultDal } = {}) {
  async function kunjunganAda(kunjunganId: string) {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return kunjungan;
  }

  async function siapkan(kunjunganId: string, input: ObservationInput, actor: Actor) {
    const { pasien } = await kunjunganAda(kunjunganId);
    const waktuObservasi = waktuUkur(input.waktuObservasi, clock.now());
    const vital = keVital(input);
    const galat = galatTandaVital(vital, acuanPada(pasien.tanggalLahir, waktuObservasi).kelompok);
    if (Object.keys(galat).length > 0) throw galatIsian(galat);
    const [perawat, aturan] = await Promise.all([resolveActorNama(actor), muatAturanShift()]);
    return {
      ...vital,
      kunjunganId,
      statusKesadaran: input.statusKesadaran,
      tidakDinilai: input.tidakDinilai,
      shift: dinasSaat(aturan, waktuObservasi).shift,
      perawat,
      waktuObservasi,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    };
  }

  const kiriman = (permintaanId: string | undefined, kunjunganId: string, actor: Actor) => () =>
    kirimanMilik(permintaanId, actor, (id) => dal.findKiriman(id, kunjunganId));

  async function record(kunjunganId: string, input: ObservationInput, actor: Actor, permintaanId?: string): Promise<ObservationDTO> {
    return keObservasiDTO(await simpanKiriman(
      async () => dal.create({ id: permintaanId, ...(await siapkan(kunjunganId, input, actor)) }),
      kiriman(permintaanId, kunjunganId, actor),
    ));
  }

  async function catatanAda(kunjunganId: string, observasiId: string, tx?: Tx): Promise<ObservationEntity> {
    const baris = await dal.findKiriman(observasiId, kunjunganId, tx);
    if (!baris) throw Errors.notFound("Catatan tanda vital tidak ditemukan");
    return baris;
  }

  async function tarik(kunjunganId: string, observasiId: string, cap: Omit<defaultDal.TarikData, "ditarikAt">, tx?: Tx): Promise<void> {
    if (await dal.tarik(observasiId, kunjunganId, { ...cap, ditarikAt: clock.now() }, tx)) return;
    await catatanAda(kunjunganId, observasiId, tx);
    throw Errors.conflict(SUDAH_DITARIK);
  }

  async function ganti(
    kunjunganId: string, observasiId: string, alasan: string, input: ObservationInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<ObservationEntity> {
    const pengganti = await siapkan(kunjunganId, input, actor);
    return transaction(async (tx) => {
      await tarik(kunjunganId, observasiId, { alasanTarik: alasan, ditarikOleh: pengganti.perawat, ditarikUserId: actor.userId }, tx);
      return dal.create({ id: permintaanId, ...pengganti, mengoreksiId: observasiId }, tx);
    });
  }

  async function batalkan(kunjunganId: string, observasiId: string, alasan: string, actor: Actor): Promise<ObservationEntity> {
    const { ditarikAt, ditarikUserId, alasanTarik, pengganti } = await catatanAda(kunjunganId, observasiId);
    const kirimanUlang = ditarikAt && !pengganti && ditarikUserId === actor.userId && alasanTarik === alasan;
    if (!kirimanUlang) {
      const ditarikOleh = await resolveActorNama(actor);
      await tarik(kunjunganId, observasiId, { alasanTarik: alasan, ditarikOleh, ditarikUserId: actor.userId });
    }
    return catatanAda(kunjunganId, observasiId);
  }

  async function koreksi(
    kunjunganId: string, observasiId: string, { alasan, pengganti }: KoreksiObservasiInput, actor: Actor, permintaanId?: string,
  ): Promise<ObservationDTO> {
    if (!pengganti) return keObservasiDTO(await batalkan(kunjunganId, observasiId, alasan, actor));
    return keObservasiDTO(await simpanKiriman(
      () => ganti(kunjunganId, observasiId, alasan, pengganti, actor, permintaanId),
      kiriman(permintaanId, kunjunganId, actor),
    ));
  }

  async function daftar(kunjunganId: string, { limit, cursor }: DaftarObservasiQuery): Promise<{ items: ObservationDTO[]; cursor: string | null }> {
    await kunjunganAda(kunjunganId);
    const baris = await dal.halaman(kunjunganId, { limit: limit + 1, cursor });
    const items = baris.slice(0, limit);
    return { items: items.map(keObservasiDTO), cursor: baris.length > limit ? items[items.length - 1].id : null };
  }

  async function ringkas(kunjunganId: string): Promise<RingkasVitalDTO> {
    const { pasien } = await kunjunganAda(kunjunganId);
    const [terbaru, pertama, terakhir, jumlah] = await Promise.all([
      dal.pengukuranTerbaru([kunjunganId]), dal.pertama(kunjunganId), dal.terakhir(kunjunganId), dal.jumlah(kunjunganId),
    ]);
    return {
      acuan: acuanPada(pasien.tanggalLahir, clock.now()),
      terkini: susunTerkini(terbaru.map(berwaktu)),
      pertama: pertama && keObservasiDTO(pertama),
      terakhir: terakhir && keObservasiDTO(terakhir),
      jumlah,
    };
  }

  return { record, koreksi, daftar, ringkas };
}

export const observationService = makeObservationService();
