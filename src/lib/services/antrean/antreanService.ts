import type { AksiAntrean } from "@/lib/antrean/aturan/alur";
import { hariIni, samaHari, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { assertCan, type Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as riwayatDal from "@/lib/dal/antrean/riwayatDal";
import * as sesiLoketDal from "@/lib/dal/antrean/sesiLoketDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type {
  AksiManual,
  AntreanDetailDTO,
  AntreanDTO,
  BatalAntreanInput,
  DaftarAntreanQuery,
  UbahStatusInput,
} from "@/lib/schemas/antrean/antrean";
import { toAntreanDTO } from "./antreanMapper";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { pelakuDari } from "./pelaku";

const DI_FARMASI = ["MenungguFarmasi", "DipanggilFarmasi", "DilayaniFarmasi"];

function aksiUntuk(aksi: AksiManual, status: string): AksiAntrean {
  if (aksi === "layani") return "layaniAdmisi";
  if (aksi === "tidakHadir") return "tidakHadir";
  return DI_FARMASI.includes(status) ? "panggilFarmasi" : "panggilAdmisi";
}

export function makeAntreanService(deps: { clock?: Clock; mesin?: MesinAntrean } = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;

  async function wajibAda(id: string, version?: number): Promise<AntreanEntity> {
    const antrean = await antreanDal.findById(id);
    if (!antrean) throw Errors.notFound("Antrean tidak ditemukan");
    if (version !== undefined && antrean.version !== version) throw Errors.conflictVersion();
    return antrean;
  }

  async function list(query: DaftarAntreanQuery): Promise<{ items: AntreanDTO[]; cursor: string | null }> {
    const { tanggal, ...saring } = query;
    const { items, nextCursor } = await antreanDal.list({
      ...saring,
      tanggal: tanggalDb(tanggal ?? hariIni(clock.now())),
    });
    return { items: items.map(toAntreanDTO), cursor: nextCursor };
  }

  async function detail(id: string): Promise<AntreanDetailDTO> {
    const [antrean, riwayat] = await Promise.all([wajibAda(id), riwayatDal.listByAntrean(id)]);
    return {
      ...toAntreanDTO(antrean),
      riwayat: riwayat.map((r) => ({
        id: r.id,
        aksi: r.aksi,
        keterangan: r.keterangan,
        data: r.data,
        oleh: r.oleh,
        waktu: r.waktu.toISOString(),
      })),
    };
  }

  async function loketPetugas(antrean: AntreanEntity, actor: Actor): Promise<string | undefined> {
    const sesi = await sesiLoketDal.findTerbukaPetugas(actor.userId);
    if (sesi && samaHari(sesi.dibukaAt, clock.now())) return sesi.loketId;
    return antrean.loketId ?? undefined;
  }

  async function ubahStatus(id: string, input: UbahStatusInput, actor: Actor): Promise<AntreanDTO> {
    const antrean = await wajibAda(id, input.expectedVersion);
    const aksi = aksiUntuk(input.aksi, antrean.status);
    const diFarmasi = aksi === "panggilFarmasi";
    if (!diFarmasi) assertCan(actor, "antrean.loket", "create");
    const pelaku = await pelakuDari(actor);
    const loketId = diFarmasi ? undefined : await loketPetugas(antrean, actor);
    return toAntreanDTO(await transaction((tx) => mesin.langkahWajib(antrean, aksi, pelaku, tx, { loketId })));
  }

  async function batal(id: string, input: BatalAntreanInput, actor: Actor): Promise<AntreanDTO> {
    const antrean = await wajibAda(id, input.expectedVersion);
    if (antrean.kunjungan) {
      throw Errors.forbiddenState("Pasien sudah terdaftar di poli. Batalkan lewat kunjungannya");
    }
    const pelaku = await pelakuDari(actor);
    const hasil = await transaction((tx) =>
      mesin.langkahWajib(antrean, "batal", pelaku, tx, {
        keterangan: input.alasan,
        patch: { alasanBatal: input.alasan },
      }),
    );
    return toAntreanDTO(hasil);
  }

  return { list, detail, ubahStatus, batal };
}

export const antreanService = makeAntreanService();
