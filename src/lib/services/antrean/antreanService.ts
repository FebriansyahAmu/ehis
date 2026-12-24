import { SEBELUM_POLI, type AksiAntrean } from "@/lib/antrean/aturan/alur";
import { hariIni, samaHari, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { assertCan, type Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as identitasDal from "@/lib/dal/antrean/identitasDal";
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
  TautkanPasienInput,
  UbahStatusInput,
} from "@/lib/schemas/antrean/antrean";
import type { StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { toAntreanDTO } from "./antreanMapper";
import { checkinService } from "./checkinService";
import { pastikanHarinya, pastikanHarinyaTiba } from "./hariAntrean";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { pastikanUntukPasien } from "./pasienAntrean";
import { pelakuDari } from "./pelaku";
import { tidakHadirService } from "./tidakHadirService";

interface LangkahLoket {
  aksi: AksiAntrean;
  kegiatan: string;
}

const LANGKAH_LOKET: Record<Exclude<AksiManual, "hadir" | "tidakHadir">, LangkahLoket> = {
  panggil: { aksi: "panggilAdmisi", kegiatan: "Pemanggilan" },
  layani: { aksi: "layaniAdmisi", kegiatan: "Pelayanan loket" },
};

function pastikanTanpaKunjungan({ kunjungan }: AntreanEntity): void {
  if (kunjungan) throw Errors.forbiddenState("Pasien sudah terdaftar di poli. Ubah atau batalkan lewat kunjungannya");
}

interface Deps {
  clock?: Clock;
  mesin?: MesinAntrean;
  checkin?: typeof checkinService.checkin;
  tandaiTidakHadir?: typeof tidakHadirService.tandai;
}

export function makeAntreanService(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;
  const checkin = deps.checkin ?? checkinService.checkin;
  const tandaiTidakHadir = deps.tandaiTidakHadir ?? tidakHadirService.tandai;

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

  async function loketDibuka(actor: Actor): Promise<string | undefined> {
    const sesi = await sesiLoketDal.findTerbukaPetugas(actor.userId);
    const admisi = sesi?.loket.pos.layanan === "Admisi" && samaHari(sesi.dibukaAt, clock.now());
    return admisi ? sesi.loketId : undefined;
  }

  async function hadir(antrean: AntreanEntity, actor: Actor): Promise<AntreanDTO> {
    if (antrean.status !== "Booked") throw Errors.forbiddenState("Pasien ini sudah check-in");
    return toAntreanDTO(await checkin(antrean, actor, { loketId: await loketDibuka(actor) }));
  }

  async function pelaksana(antrean: AntreanEntity, actor: Actor) {
    const [pelaku, dibuka] = await Promise.all([pelakuDari(actor), loketDibuka(actor)]);
    return { pelaku, loketId: dibuka ?? antrean.loketId ?? undefined };
  }

  async function tidakHadir(antrean: AntreanEntity, actor: Actor): Promise<AntreanDTO> {
    if (antrean.kunjungan) assertCan(actor, "registration.kunjungan", "update");
    pastikanHarinyaTiba(antrean, clock.now());
    const { pelaku, loketId } = await pelaksana(antrean, actor);
    return toAntreanDTO(await transaction((tx) => tandaiTidakHadir(antrean, pelaku, tx, loketId)));
  }

  async function ubahStatus(id: string, { aksi, expectedVersion }: UbahStatusInput, actor: Actor): Promise<AntreanDTO> {
    assertCan(actor, "antrean.loket", "create");
    const antrean = await wajibAda(id, expectedVersion);
    if (aksi === "hadir") return hadir(antrean, actor);
    if (aksi === "tidakHadir") return tidakHadir(antrean, actor);
    const langkah = LANGKAH_LOKET[aksi];
    pastikanHarinya(antrean, clock.now(), langkah.kegiatan);
    const { pelaku, loketId } = await pelaksana(antrean, actor);
    return toAntreanDTO(await transaction((tx) => mesin.langkahWajib(antrean, langkah.aksi, pelaku, tx, { loketId })));
  }

  async function tautkanPasien(id: string, input: TautkanPasienInput, actor: Actor): Promise<AntreanDTO> {
    assertCan(actor, "antrean.loket", "create");
    const [antrean, pasien] = await Promise.all([
      wajibAda(id, input.expectedVersion),
      identitasDal.findPasien({ noRm: input.noRm }),
    ]);
    if (!pasien) throw Errors.notFound("Pasien tidak ditemukan");
    if (antrean.pasien?.id === pasien.id) return toAntreanDTO(antrean);
    pastikanTanpaKunjungan(antrean);
    if (!SEBELUM_POLI.includes(antrean.status as StatusAntrean)) {
      throw Errors.forbiddenState("Data pasien hanya bisa diisi selama antrean masih di admisi");
    }
    const [pelaku, loketId] = await Promise.all([pelakuDari(actor), loketDibuka(actor)]);
    await transaction(async (tx) => {
      await pastikanUntukPasien(antreanDal, antrean, { pasienId: pasien.id, poliId: antrean.poliId }, tx);
      await mesin.perbarui(antrean, "tautkanPasien", { pasienId: pasien.id }, pelaku, tx, { loketId });
    });
    return toAntreanDTO(await wajibAda(id));
  }

  async function batal(id: string, input: BatalAntreanInput, actor: Actor): Promise<AntreanDTO> {
    const antrean = await wajibAda(id, input.expectedVersion);
    pastikanTanpaKunjungan(antrean);
    const [pelaku, loketId] = await Promise.all([pelakuDari(actor), loketDibuka(actor)]);
    const hasil = await transaction((tx) =>
      mesin.langkahWajib(antrean, "batal", pelaku, tx, {
        loketId,
        keterangan: input.alasan,
        patch: { alasanBatal: input.alasan },
      }),
    );
    return toAntreanDTO(hasil);
  }

  return { list, detail, ubahStatus, tautkanPasien, batal };
}

export const antreanService = makeAntreanService();
