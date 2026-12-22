import { hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { hurufKosong } from "@/lib/antrean/loketAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hitungDiLoket } from "@/lib/dal/antrean/antreanDal";
import * as defaultDal from "@/lib/dal/antrean/pengaturanDal";
import type { LoketEntity, PoliEntity, PosEntity } from "@/lib/dal/antrean/pengaturanDal";
import * as riwayatDal from "@/lib/dal/antrean/riwayatDal";
import * as sesiLoketDal from "@/lib/dal/antrean/sesiLoketDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { KelompokPasien } from "@/lib/schemas/antrean/nilai";
import type {
  BuatLoketInput,
  BuatPoliInput,
  BuatPosInput,
  LoketDTO,
  PoliAntreanDTO,
  PosDTO,
  UbahLoketInput,
  UbahPoliInput,
  UbahPosInput,
} from "@/lib/schemas/antrean/pengaturan";
import { pastikanPoliklinik } from "@/lib/services/master/poliklinik";
import { pelakuDari } from "./pelaku";

const toLoketDTO = (l: LoketEntity): LoketDTO => ({
  id: l.id,
  posId: l.posId,
  nama: l.nama,
  huruf: l.huruf,
  terimaNomor: l.terimaNomor,
  urutan: l.urutan,
  version: l.version,
});

const toPosDTO = (p: PosEntity): PosDTO => ({
  id: p.id,
  nama: p.nama,
  urutan: p.urutan,
  kelompokPasienBaru: p.kelompokPasienBaru as KelompokPasien[],
  poliIds: p.poli.map((x) => x.poliId),
  loket: p.loket.map(toLoketDTO),
  version: p.version,
});

const toPoliDTO = (p: PoliEntity): PoliAntreanDTO => ({
  id: p.id,
  locationId: p.locationId,
  kode: p.kode,
  kodeBpjs: p.kodeBpjs,
  nama: p.location.nama,
  aktif: p.aktif,
  version: p.version,
});

export function makePengaturanAntreanService(deps: { clock?: Clock; dal?: typeof defaultDal } = {}) {
  const clock = deps.clock ?? systemClock;
  const dal = deps.dal ?? defaultDal;

  async function posWajib(id: string, tx?: Tx): Promise<PosEntity> {
    const pos = await dal.findPos(id, tx);
    if (!pos) throw Errors.notFound("Pos pelayanan tidak ditemukan");
    return pos;
  }

  async function loketWajib(id: string, tx?: Tx) {
    const loket = await dal.findLoket(id, tx);
    if (!loket) throw Errors.notFound("Loket tidak ditemukan");
    return loket;
  }

  async function listPos(): Promise<PosDTO[]> {
    return (await dal.listPos()).map(toPosDTO);
  }

  async function buatPos({ poliIds, ...data }: BuatPosInput): Promise<PosDTO> {
    return transaction(async (tx) => {
      const pos = await dal.createPos(data, tx);
      await dal.gantiPoliPos(pos.id, poliIds, tx);
      return toPosDTO(await posWajib(pos.id, tx));
    });
  }

  async function ubahPos(id: string, { expectedVersion, poliIds, ...data }: UbahPosInput): Promise<PosDTO> {
    return transaction(async (tx) => {
      await posWajib(id, tx);
      if (!(await dal.ubahPos(id, expectedVersion, data, tx))) throw Errors.conflictVersion();
      if (poliIds) await dal.gantiPoliPos(id, poliIds, tx);
      return toPosDTO(await posWajib(id, tx));
    });
  }

  async function hapusPos(id: string, version: number): Promise<void> {
    await transaction(async (tx) => {
      const pos = await posWajib(id, tx);
      if (pos.loket.length > 0) throw Errors.forbiddenState("Hapus loket di pos ini terlebih dahulu");
      if (!(await dal.hapusPos(id, version, clock.now(), tx))) throw Errors.conflictVersion();
    });
  }

  async function buatLoket(posId: string, input: BuatLoketInput): Promise<LoketDTO> {
    return transaction(async (tx) => {
      await posWajib(posId, tx);
      const huruf = input.huruf ?? hurufKosong(await dal.listHuruf(tx));
      return toLoketDTO(await dal.createLoket({ ...input, posId, huruf }, tx));
    });
  }

  async function ubahLoket(id: string, { expectedVersion, ...data }: UbahLoketInput): Promise<LoketDTO> {
    await loketWajib(id);
    if (!(await dal.ubahLoket(id, expectedVersion, data))) throw Errors.conflictVersion();
    return toLoketDTO(await loketWajib(id));
  }

  async function hapusLoket(id: string, version: number, actor: Actor): Promise<void> {
    const pelaku = await pelakuDari(actor);
    await transaction(async (tx) => {
      const loket = await loketWajib(id, tx);
      const sesi = await sesiLoketDal.findTerbukaLoket(id, tx);
      if (sesi) throw Errors.forbiddenState(`${loket.nama} masih dibuka oleh ${sesi.petugas}`);
      const kini = clock.now();
      const menunggu = (await hitungDiLoket(tanggalDb(hariIni(kini)), tx)).get(id);
      if (menunggu) throw Errors.forbiddenState(`Masih ada ${menunggu} pasien di antrean ${loket.nama}`);
      if (!(await dal.hapusLoket(id, version, kini, tx))) throw Errors.conflictVersion();
      await riwayatDal.create(
        {
          loketId: id,
          aksi: "hapusLoket",
          keterangan: `${loket.nama} (${loket.huruf})`,
          oleh: pelaku.nama,
          olehUserId: pelaku.userId,
          waktu: kini,
        },
        tx,
      );
    });
  }

  async function listPoli(): Promise<PoliAntreanDTO[]> {
    return (await dal.listPoli()).map(toPoliDTO);
  }

  async function buatPoli(input: BuatPoliInput): Promise<PoliAntreanDTO> {
    await pastikanPoliklinik(input.locationId);
    return toPoliDTO(await dal.createPoli(input));
  }

  async function ubahPoli(id: string, { expectedVersion, ...data }: UbahPoliInput): Promise<PoliAntreanDTO> {
    if (!(await dal.findPoli(id))) throw Errors.notFound("Poli antrean tidak ditemukan");
    if (!(await dal.ubahPoli(id, expectedVersion, data))) throw Errors.conflictVersion();
    const segar = await dal.findPoli(id);
    if (!segar) throw Errors.notFound("Poli antrean tidak ditemukan");
    return toPoliDTO(segar);
  }

  return { listPos, buatPos, ubahPos, hapusPos, buatLoket, ubahLoket, hapusLoket, listPoli, buatPoli, ubahPoli };
}

export const pengaturanAntreanService = makePengaturanAntreanService();
