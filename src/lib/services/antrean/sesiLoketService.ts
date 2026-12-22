import { awalHari, hariIni, samaHari, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import * as riwayatDal from "@/lib/dal/antrean/riwayatDal";
import * as sesiLoketDal from "@/lib/dal/antrean/sesiLoketDal";
import type { SesiLoketEntity } from "@/lib/dal/antrean/sesiLoketDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors, isAppError } from "@/lib/errors/appError";
import {
  AKSI_DI_LOKET,
  type AksiDiLoket,
  type BukaSesiInput,
  type PanggilanLoketDTO,
  type RiwayatLoketDTO,
  type SaringJenisPasien,
  type SesiLoketDTO,
} from "@/lib/schemas/antrean/sesiLoket";
import { toAntreanDTO } from "./antreanMapper";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { pelakuDari, type Pelaku } from "./pelaku";

const CALON_PER_LOKET = 5;
const RIWAYAT_MAKS = 500;
const DITUTUP_OTOMATIS = "Ditutup otomatis: sesi hari sebelumnya belum ditutup";

const toDTO = (s: SesiLoketEntity, actor: Actor): SesiLoketDTO => ({
  id: s.id,
  loket: {
    id: s.loket.id,
    nama: s.loket.nama,
    huruf: s.loket.huruf,
    posId: s.loket.posId,
    pos: s.loket.pos.nama,
  },
  petugas: s.petugas,
  milikSaya: s.petugasUserId === actor.userId,
  jenisPasien: s.jenisPasien as SaringJenisPasien,
  dibukaAt: s.dibukaAt.toISOString(),
  ditutupAt: s.ditutupAt?.toISOString() ?? null,
});

const bolehMengaturLoket = (actor: Actor): boolean =>
  actor.isSuperuser || actor.permissions.has("*") || actor.permissions.has("antrean.pengaturan:update");

export function makeSesiLoketService(deps: { clock?: Clock; mesin?: MesinAntrean } = {}) {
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
    if (!sesi) throw Errors.notFound("Sesi loket tidak ditemukan");
    return sesi;
  }

  async function sesiTerbuka(id: string): Promise<SesiLoketEntity> {
    const sesi = await wajibAda(id);
    if (sesi.ditutupAt) throw Errors.forbiddenState("Sesi loket sudah ditutup");
    return sesi;
  }

  async function list(actor: Actor): Promise<SesiLoketDTO[]> {
    return (await sesiLoketDal.listTerbuka(awalHari(clock.now()))).map((s) => toDTO(s, actor));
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
    return baris.map((r) => ({
      id: r.id,
      aksi: r.aksi as AksiDiLoket,
      nomor: r.antrean ? formatNomor(r.antrean.awalan, r.antrean.angka) : null,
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

  async function buka(input: BukaSesiInput, actor: Actor): Promise<SesiLoketDTO> {
    const pelaku = await pelakuDari(actor);
    return transaction(async (tx) => {
      if (!(await pengaturanDal.findLoket(input.loketId, tx))) throw Errors.notFound("Loket tidak ditemukan");
      const kini = clock.now();
      const dipakai = await sesiLoketDal.findTerbukaLoket(input.loketId, tx);
      if (dipakai) {
        await lepaskanSesiLama(dipakai, `${dipakai.loket.nama} sedang dipakai ${dipakai.petugas}`, pelaku, kini, tx);
      }
      const lain = await sesiLoketDal.findTerbukaPetugas(actor.userId, tx);
      if (lain) {
        await lepaskanSesiLama(lain, `Anda masih membuka ${lain.loket.nama}. Tutup dahulu loket itu`, pelaku, kini, tx);
      }
      const sesi = await sesiLoketDal.create(
        { ...input, petugas: pelaku.nama, petugasUserId: actor.userId, dibukaAt: kini },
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
      return await transaction((tx) => mesin.langkah(a, "panggilAdmisi", pelaku, tx, { loketId }));
    } catch (e) {
      if (isAppError(e) && e.code === "CONFLICT_VERSION") return null;
      throw e;
    }
  }

  async function panggilBerikutnya(id: string, actor: Actor): Promise<PanggilanLoketDTO> {
    const sesi = await sesiTerbuka(id);
    if (sesi.petugasUserId !== actor.userId) throw Errors.forbidden("Sesi loket ini dibuka petugas lain");
    const kini = clock.now();
    if (!samaHari(sesi.dibukaAt, kini)) {
      throw Errors.forbiddenState("Sesi loket ini dari hari sebelumnya. Buka loket lagi untuk melayani hari ini");
    }
    const pelaku = await pelakuDari(actor);
    const teman = (await pengaturanDal.listLoketPos(sesi.loket.posId)).filter((l) => l.id !== sesi.loketId);
    const tanggal = tanggalDb(hariIni(kini));
    const jenisPasien = sesi.jenisPasien === "Baru" || sesi.jenisPasien === "Lama" ? sesi.jenisPasien : undefined;

    for (const loketIds of [[sesi.loketId], teman.map((l) => l.id)]) {
      const calon = await antreanDal.listMenungguLoket({ tanggal, loketIds, jenisPasien, limit: CALON_PER_LOKET });
      for (const a of calon) {
        const terpanggil = await cobaPanggil(a, sesi.loketId, pelaku);
        if (!terpanggil) continue;
        const dibantu = teman.find((l) => l.id === terpanggil.loketId);
        return { antrean: toAntreanDTO(terpanggil), membantuLoket: dibantu?.nama ?? null };
      }
    }
    throw Errors.notFound("Belum ada pasien yang menunggu di loket ini");
  }

  return { list, riwayat, buka, tutup, panggilBerikutnya };
}

export const sesiLoketService = makeSesiLoketService();
