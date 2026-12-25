import { AKSI_PANGGIL, type AksiAntrean } from "@/lib/antrean/aturan/alur";
import { depoLain, keadaanResep, type AsalObat } from "@/lib/antrean/aturan/farmasi";
import { awalHari, hariIni, samaHari, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { nomorBerlaku, nomorDatang } from "@/lib/antrean/nomorAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import * as riwayatDal from "@/lib/dal/antrean/riwayatDal";
import * as sesiLoketDal from "@/lib/dal/antrean/sesiLoketDal";
import type { SesiLoketEntity } from "@/lib/dal/antrean/sesiLoketDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors, isAppError } from "@/lib/errors/appError";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import {
  AKSI_DI_LOKET,
  type AksiDiLoket,
  type BukaSesiInput,
  type MenungguLoketDTO,
  type PanggilPasienInput,
  type PanggilanLoketDTO,
  type RiwayatLoketDTO,
  type SaringJenisPasien,
  type SesiLoketDTO,
} from "@/lib/schemas/antrean/sesiLoket";
import { toAntreanDTO } from "./antreanMapper";
import { pastikanHarinya } from "./hariAntrean";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { pelakuDari, type Pelaku } from "./pelaku";

const CALON_PER_LOKET = 5;
const RIWAYAT_MAKS = 500;
const DITUTUP_OTOMATIS = "Ditutup otomatis: sesi hari sebelumnya belum ditutup";

const toDTO = (s: SesiLoketEntity, actor: Actor): SesiLoketDTO => ({
  id: s.id,
  layanan: s.loket.pos.layanan as LayananLoket,
  loket: {
    id: s.loket.id,
    nama: s.loket.nama,
    posId: s.loket.posId,
    pos: s.loket.pos.nama,
  },
  petugas: s.petugas,
  milikSaya: s.petugasUserId === actor.userId,
  jenisPasien: s.jenisPasien as SaringJenisPasien,
  dibukaAt: s.dibukaAt.toISOString(),
  ditutupAt: s.ditutupAt?.toISOString() ?? null,
});

const TANPA_LOKET: MenungguLoketDTO = { loket: null, jumlah: 0 };

const jenisDilayani = ({ jenisPasien }: SesiLoketEntity) =>
  jenisPasien === "Baru" || jenisPasien === "Lama" ? jenisPasien : undefined;

const BELUM_ADA: Record<LayananLoket, string> = {
  Admisi: "Belum ada pasien yang menunggu di loket ini",
  Farmasi: "Belum ada nomor farmasi yang obatnya siap diserahkan",
};

const resepBerjalan = async ({ kunjungan }: AntreanEntity): Promise<AsalObat[]> =>
  kunjungan ? resepDal.listBerjalan(kunjungan.id) : [];

const aksiLewati = (resep: AsalObat[]): AksiAntrean =>
  keadaanResep(resep.map((r) => r.status)) === "disiapkan" ? "lewatiFarmasi" : "lewatiTelaah";

const bolehMengaturLoket = (actor: Actor): boolean =>
  actor.isSuperuser || actor.permissions.has("*") || actor.permissions.has("antrean.pengaturan:update");

export function makeSesiLoketService(
  layanan: LayananLoket,
  deps: { clock?: Clock; mesin?: MesinAntrean } = {},
) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;

  const catat = (
    sesi: SesiLoketEntity,
    aksi: "bukaLoket" | "tutupLoket",
    pelaku: Pelaku,
    waktu: Date,
    tx: Tx,
    keterangan?: string,
  ) =>
    riwayatDal.create(
      {
        loketId: sesi.loketId,
        aksi,
        keterangan,
        data: { sesiId: sesi.id },
        oleh: pelaku.nama,
        olehUserId: pelaku.userId,
        waktu,
      },
      tx,
    );

  async function wajibAda(id: string): Promise<SesiLoketEntity> {
    const sesi = await sesiLoketDal.findById(id);
    if (sesi?.loket.pos.layanan !== layanan) throw Errors.notFound("Sesi loket tidak ditemukan");
    return sesi;
  }

  async function sesiTerbuka(id: string): Promise<SesiLoketEntity> {
    const sesi = await wajibAda(id);
    if (sesi.ditutupAt) throw Errors.forbiddenState("Sesi loket sudah ditutup");
    return sesi;
  }

  async function list(actor: Actor): Promise<SesiLoketDTO[]> {
    return (await sesiLoketDal.listTerbuka(layanan, awalHari(clock.now()))).map((s) => toDTO(s, actor));
  }

  async function riwayat(id: string): Promise<RiwayatLoketDTO[]> {
    const { loketId, dibukaAt, ditutupAt } = await wajibAda(id);
    const baris = await riwayatDal.listDiLoket({
      loketId,
      aksi: AKSI_DI_LOKET,
      sejak: dibukaAt,
      sampai: ditutupAt,
      limit: RIWAYAT_MAKS,
    });
    const nomor = layanan === "Farmasi" ? nomorBerlaku : nomorDatang;
    return baris.map((r) => ({
      id: r.id,
      aksi: r.aksi as AksiDiLoket,
      nomor: r.antrean ? nomor(r.antrean) : null,
      keterangan: r.keterangan,
      oleh: r.oleh,
      waktu: r.waktu.toISOString(),
    }));
  }

  async function lepaskanSesiLama(sesi: SesiLoketEntity, pesan: string, pelaku: Pelaku, kini: Date, tx: Tx) {
    if (samaHari(sesi.dibukaAt, kini)) throw Errors.conflict(pesan);
    if (!(await sesiLoketDal.tutup(sesi.id, kini, tx))) return;
    await catat(sesi, "tutupLoket", pelaku, kini, tx, DITUTUP_OTOMATIS);
  }

  async function buka({ loketId, jenisPasien }: BukaSesiInput, actor: Actor): Promise<SesiLoketDTO> {
    const pelaku = await pelakuDari(actor);
    return transaction(async (tx) => {
      const loket = await pengaturanDal.findLoket(loketId, tx);
      if (loket?.pos.layanan !== layanan) throw Errors.notFound("Loket tidak ditemukan");
      const kini = clock.now();
      const dipakai = await sesiLoketDal.findTerbukaLoket(loketId, tx);
      if (dipakai) {
        await lepaskanSesiLama(dipakai, `${dipakai.loket.nama} sedang dipakai ${dipakai.petugas}`, pelaku, kini, tx);
      }
      const lain = await sesiLoketDal.findTerbukaPetugas(actor.userId, tx);
      if (lain) {
        const { nama, pos } = lain.loket;
        await lepaskanSesiLama(lain, `Anda masih membuka ${nama} di ${pos.nama}. Tutup dahulu loket itu`, pelaku, kini, tx);
      }
      const sesi = await sesiLoketDal.create(
        {
          loketId,
          jenisPasien: layanan === "Farmasi" ? "Semua" : jenisPasien,
          petugas: pelaku.nama,
          petugasUserId: actor.userId,
          dibukaAt: kini,
        },
        tx,
      );
      await catat(sesi, "bukaLoket", pelaku, kini, tx);
      return toDTO(sesi, actor);
    });
  }

  async function tutup(id: string, actor: Actor): Promise<SesiLoketDTO> {
    const sesi = await sesiTerbuka(id);
    if (sesi.petugasUserId !== actor.userId && !bolehMengaturLoket(actor)) {
      throw Errors.forbidden("Hanya petugas yang membuka loket yang bisa menutupnya");
    }
    const pelaku = await pelakuDari(actor);
    const kini = clock.now();
    await transaction(async (tx) => {
      if (!(await sesiLoketDal.tutup(id, kini, tx))) throw Errors.conflictVersion();
      await catat(sesi, "tutupLoket", pelaku, kini, tx);
    });
    return toDTO({ ...sesi, ditutupAt: kini }, actor);
  }

  async function cobaPanggil(a: AntreanEntity, loketId: string, pelaku: Pelaku): Promise<AntreanEntity | null> {
    try {
      return await transaction((tx) => mesin.langkah(a, AKSI_PANGGIL[layanan], pelaku, tx, { loketId }));
    } catch (e) {
      if (isAppError(e) && e.code === "CONFLICT_VERSION") return null;
      throw e;
    }
  }

  const depoDilayani = async ({ loket }: SesiLoketEntity): Promise<string[] | undefined> =>
    layanan === "Farmasi" ? pengaturanDal.listKodeDepoPos(loket.posId) : undefined;

  async function menunggu(actor: Actor): Promise<MenungguLoketDTO> {
    const sesi = await sesiLoketDal.findTerbukaPetugas(actor.userId);
    const kini = clock.now();
    if (sesi?.loket.pos.layanan !== layanan || !samaHari(sesi.dibukaAt, kini)) return TANPA_LOKET;
    const jumlah = await antreanDal.hitungSiapDipanggil({
      layanan,
      tanggal: tanggalDb(hariIni(kini)),
      loketIds: [sesi.loketId],
      depoKode: await depoDilayani(sesi),
      jenisPasien: jenisDilayani(sesi),
    });
    return { loket: sesi.loket.nama, jumlah };
  }

  function pastikanHariIni(sesi: SesiLoketEntity): void {
    if (samaHari(sesi.dibukaAt, clock.now())) return;
    throw Errors.forbiddenState("Sesi loket ini dari hari sebelumnya. Buka loket lagi untuk melayani hari ini");
  }

  async function panggilBerikutnya(id: string, actor: Actor): Promise<PanggilanLoketDTO> {
    const sesi = await sesiTerbuka(id);
    if (sesi.petugasUserId !== actor.userId) throw Errors.forbidden("Sesi loket ini dibuka petugas lain");
    pastikanHariIni(sesi);
    const pelaku = await pelakuDari(actor);
    const satuUrutan = layanan === "Farmasi";
    const sepos = satuUrutan ? [] : await pengaturanDal.listLoketPos(sesi.loket.posId);
    const teman = sepos.filter((l) => l.id !== sesi.loketId);
    const tanggal = tanggalDb(hariIni(clock.now()));
    const jenisPasien = jenisDilayani(sesi);
    const depoKode = await depoDilayani(sesi);
    const giliran = satuUrutan ? [undefined] : [[sesi.loketId], teman.map((l) => l.id)];

    for (const loketIds of giliran) {
      const calon = await antreanDal.listSiapDipanggil({
        layanan,
        tanggal,
        loketIds,
        depoKode,
        jenisPasien,
        limit: CALON_PER_LOKET,
      });
      for (const a of calon) {
        const terpanggil = await cobaPanggil(a, sesi.loketId, pelaku);
        if (!terpanggil) continue;
        const dibantu = teman.find((l) => l.id === terpanggil.loketId);
        return { antrean: toAntreanDTO(terpanggil), membantuLoket: dibantu?.nama ?? null };
      }
    }
    throw Errors.notFound(BELUM_ADA[layanan]);
  }

  async function sesiBertugas(actor: Actor): Promise<SesiLoketEntity> {
    const sesi = await sesiLoketDal.findTerbukaPetugas(actor.userId);
    if (sesi?.loket.pos.layanan !== layanan) throw Errors.forbiddenState("Buka loket dahulu sebelum memanggil pasien");
    pastikanHariIni(sesi);
    return sesi;
  }

  async function antreanSegar(id: string, version: number): Promise<AntreanEntity> {
    const antrean = await antreanDal.findById(id);
    if (!antrean) throw Errors.notFound("Antrean tidak ditemukan");
    if (antrean.version !== version) throw Errors.conflictVersion();
    return antrean;
  }

  async function pastikanObatDiSini(a: AntreanEntity, posId: string): Promise<void> {
    if (a.farmasiAngka === null) throw Errors.forbiddenState("Pasien belum mengambil nomor farmasi. Beri nomor dahulu");
    const dilayani = await pengaturanDal.listKodeDepoPos(posId);
    if (dilayani.length === 0) return;
    const tempatLain = depoLain(await resepBerjalan(a), dilayani);
    if (tempatLain) throw Errors.forbiddenState(`Resep pasien ini dilayani di ${tempatLain}. Panggil dari loket di sana`);
  }

  async function panggilPasien(
    antreanId: string,
    { expectedVersion }: PanggilPasienInput,
    actor: Actor,
  ): Promise<AntreanDTO> {
    const { loketId, loket } = await sesiBertugas(actor);
    const antrean = await antreanSegar(antreanId, expectedVersion);
    pastikanHarinya(antrean, clock.now(), "Pemanggilan");
    if (layanan === "Farmasi") await pastikanObatDiSini(antrean, loket.posId);
    const pelaku = await pelakuDari(actor);
    return toAntreanDTO(
      await transaction((tx) => mesin.langkahWajib(antrean, AKSI_PANGGIL[layanan], pelaku, tx, { loketId })),
    );
  }

  async function lewati(antreanId: string, { expectedVersion }: PanggilPasienInput, actor: Actor): Promise<AntreanDTO> {
    const { loketId } = await sesiBertugas(actor);
    const antrean = await antreanSegar(antreanId, expectedVersion);
    if (antrean.riwayat[0]?.loket?.id !== loketId) {
      throw Errors.forbiddenState("Pasien ini dipanggil dari loket lain. Panggil dahulu dari loket ini");
    }
    const [pelaku, resep] = await Promise.all([pelakuDari(actor), resepBerjalan(antrean)]);
    return toAntreanDTO(
      await transaction((tx) => mesin.langkahWajib(antrean, aksiLewati(resep), pelaku, tx, { loketId })),
    );
  }

  return { list, menunggu, riwayat, buka, tutup, panggilBerikutnya, panggilPasien, lewati };
}

export const sesiLoketService = makeSesiLoketService("Admisi");
export const sesiFarmasiService = makeSesiLoketService("Farmasi");
