import { hariIni, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { hurufKosong, namaLoket } from "@/lib/antrean/loketAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hitungDiLoket } from "@/lib/dal/antrean/antreanDal";
import * as defaultDal from "@/lib/dal/antrean/pengaturanDal";
import type { LoketEntity, PoliEntity, PosEntity } from "@/lib/dal/antrean/pengaturanDal";
import * as riwayatDal from "@/lib/dal/antrean/riwayatDal";
import * as sesiLoketDal from "@/lib/dal/antrean/sesiLoketDal";
import * as taskDal from "@/lib/dal/antrean/taskDal";
import { listLocationsByType } from "@/lib/dal/ruanganDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import type { KelompokPasien, LayananLoket } from "@/lib/schemas/antrean/nilai";
import type {
  BuatLoketInput,
  BuatPoliInput,
  BuatPosInput,
  CalonPoliDTO,
  DepoDTO,
  LoketDTO,
  PoliAntreanDTO,
  PosDTO,
  UbahLoketInput,
  UbahPoliInput,
  UbahPosInput,
} from "@/lib/schemas/antrean/pengaturan";
import { pastikanPoliklinik } from "@/lib/services/master/poliklinik";
import { pelakuDari } from "./pelaku";

const POS_KEMBAR = "Nama ini sudah dipakai pos lain";
const LOKET_KEMBAR = "Nama atau huruf ini sudah dipakai loket lain";
const POLI_KEMBAR = "Poliklinik atau kode ini sudah terdaftar";

const urutanBerikut = (daftar: readonly { urutan: number }[]) => Math.max(-1, ...daftar.map((d) => d.urutan)) + 1;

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
  layanan: p.layanan as LayananLoket,
  urutan: p.urutan,
  kelompokPasienBaru: p.kelompokPasienBaru as KelompokPasien[],
  poliIds: p.poli.map((x) => x.poliId),
  depo: p.depo.map((x) => x.location),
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

function pastikanBolehBerhuruf(layanan: string, huruf: string | undefined): void {
  if (huruf && layanan === "Farmasi") throw Errors.validation("Loket farmasi tidak memakai huruf nomor");
}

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

  async function poliWajib(id: string, tx: Tx): Promise<PoliEntity> {
    const poli = await dal.findPoli(id, tx);
    if (!poli) throw Errors.notFound("Poli antrean tidak ditemukan");
    return poli;
  }

  async function listPos(layanan?: LayananLoket): Promise<PosDTO[]> {
    return (await dal.listPos({ layanan })).map(toPosDTO);
  }

  async function hurufBaru(layanan: string, jumlah: number, tx: Tx): Promise<(string | null)[]> {
    if (layanan === "Farmasi") return Array.from({ length: jumlah }, () => null);
    const terpakai = await dal.listHuruf(tx);
    return Array.from({ length: jumlah }, () => {
      const huruf = hurufKosong(terpakai);
      terpakai.push(huruf);
      return huruf;
    });
  }

  async function isiLoket({ id: posId, layanan }: { id: string; layanan: LayananLoket }, jumlah: number, tx: Tx) {
    for (const [urutan, huruf] of (await hurufBaru(layanan, jumlah, tx)).entries()) {
      await dal.createLoket({ posId, nama: namaLoket(layanan, urutan + 1), huruf, terimaNomor: true, urutan }, tx);
    }
  }

  async function buatPos({ poliIds, jumlahLoket, ...data }: BuatPosInput): Promise<PosDTO> {
    return transaction(async (tx) => {
      const urutan = urutanBerikut(await dal.listPos({}, tx));
      const pos = await tolakKembar(dal.createPos({ ...data, urutan }, tx), POS_KEMBAR);
      if (data.layanan === "Admisi") await dal.gantiPoliPos(pos.id, poliIds, tx);
      await tolakKembar(isiLoket({ id: pos.id, layanan: data.layanan }, jumlahLoket, tx), LOKET_KEMBAR);
      return toPosDTO(await posWajib(pos.id, tx));
    });
  }

  async function listDepo(): Promise<DepoDTO[]> {
    return (await listLocationsByType("Farmasi")).map(({ id, kode, nama }) => ({ id, kode, nama }));
  }

  async function pastikanDepo(depoIds: readonly string[]): Promise<void> {
    if (depoIds.length === 0) return;
    const ada = new Set((await listDepo()).map((d) => d.id));
    if (!depoIds.every((id) => ada.has(id))) throw Errors.validation("Depo farmasi tidak ditemukan di data ruangan");
  }

  async function ubahPos(id: string, input: UbahPosInput): Promise<PosDTO> {
    const { expectedVersion, poliIds, depoIds, ...data } = input;
    await pastikanDepo(depoIds ?? []);
    return transaction(async (tx) => {
      const { layanan } = await posWajib(id, tx);
      const berhasil = await tolakKembar(dal.ubahPos(id, expectedVersion, data, tx), POS_KEMBAR);
      if (!berhasil) throw Errors.conflictVersion();
      if (poliIds && layanan === "Admisi") await dal.gantiPoliPos(id, poliIds, tx);
      if (depoIds && layanan === "Farmasi") await dal.gantiDepoPos(id, depoIds, tx);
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
      const { loket, layanan } = await posWajib(posId, tx);
      pastikanBolehBerhuruf(layanan, input.huruf);
      const huruf = input.huruf ?? (await hurufBaru(layanan, 1, tx))[0];
      const data = { ...input, posId, huruf, urutan: urutanBerikut(loket) };
      return toLoketDTO(await tolakKembar(dal.createLoket(data, tx), LOKET_KEMBAR));
    });
  }

  async function ubahLoket(id: string, { expectedVersion, ...data }: UbahLoketInput): Promise<LoketDTO> {
    return transaction(async (tx) => {
      const { huruf, pos } = await loketWajib(id, tx);
      pastikanBolehBerhuruf(pos.layanan, data.huruf);
      const pemilik = data.huruf && data.huruf !== huruf ? await dal.findPemilikHuruf(data.huruf, tx) : null;
      if (pemilik) await dal.gantiHuruf(pemilik.id, hurufKosong(await dal.listHuruf(tx)), tx);
      const berhasil = await tolakKembar(dal.ubahLoket(id, expectedVersion, data, tx), LOKET_KEMBAR);
      if (!berhasil) throw Errors.conflictVersion();
      if (pemilik) await dal.gantiHuruf(pemilik.id, huruf, tx);
      return toLoketDTO(await loketWajib(id, tx));
    });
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
          keterangan: loket.huruf ? `${loket.nama} (${loket.huruf})` : loket.nama,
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

  async function listCalonPoli(): Promise<CalonPoliDTO[]> {
    const [poli, poliklinik] = await Promise.all([dal.listPoli(), listLocationsByType("Rawat_Jalan")]);
    const terdaftar = new Set(poli.map((p) => p.locationId));
    return poliklinik.filter((l) => !terdaftar.has(l.id)).map((l) => ({ locationId: l.id, nama: l.nama }));
  }

  async function buatPoli(input: BuatPoliInput): Promise<PoliAntreanDTO> {
    await pastikanPoliklinik(input.locationId);
    return toPoliDTO(await tolakKembar(dal.createPoli(input), POLI_KEMBAR));
  }

  async function ubahPoli(id: string, { expectedVersion, ...data }: UbahPoliInput): Promise<PoliAntreanDTO> {
    return transaction(async (tx) => {
      const { kodeBpjs } = await poliWajib(id, tx);
      const berhasil = await tolakKembar(dal.ubahPoli(id, expectedVersion, data, tx), POLI_KEMBAR);
      if (!berhasil) throw Errors.conflictVersion();
      if (kodeBpjs === null && data.kodeBpjs) await taskDal.lepasTertahanPoli(id, clock.now(), tx);
      return toPoliDTO(await poliWajib(id, tx));
    });
  }

  return {
    listPos,
    buatPos,
    ubahPos,
    hapusPos,
    listDepo,
    buatLoket,
    ubahLoket,
    hapusLoket,
    listPoli,
    listCalonPoli,
    buatPoli,
    ubahPoli,
  };
}

export const pengaturanAntreanService = makePengaturanAntreanService();
