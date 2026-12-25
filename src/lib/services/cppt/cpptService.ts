import * as defaultDal from "@/lib/dal/cppt/cpptDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { transaction } from "@/lib/db/prisma";
import { muatPencatat, resolveActorNama } from "@/lib/services/actorName";
import { systemClock, type Clock } from "@/lib/core/clock";
import { bisaVerifikasi, profesiPenulis, wajibVerifikasi } from "@/lib/cppt/aturanCppt";
import { ditulisOleh } from "@/lib/cppt/penulisCatatan";
import { Errors } from "@/lib/errors/appError";
import { simpanSekali } from "@/lib/errors/unik";
import type { Actor } from "@/lib/auth/actor";
import type { CpptEntity } from "@/lib/dal/cppt/cpptDal";
import type {
  CpptDTO, CpptEntryDTO, CpptItemInput, CpptItemUpdate, CpptRiwayatDTO, CpptVerifikasiInput,
} from "@/lib/schemas/cppt/cppt";
import { keEntryDTO, keRiwayatDTO } from "./cpptMapper";
import { bacaIsi, isiSama, kolomIsi, pasangPerubahanIsi, pastikanLengkap } from "./isiCatatan";

const SUDAH_BERUBAH = "Catatan ini sudah berubah sejak dibuka. Muat ulang, lalu periksa lagi.";

export function makeCpptService(deps: { clock?: Clock; dal?: typeof defaultDal } = {}) {
  const clock = deps.clock ?? systemClock;
  const dal = deps.dal ?? defaultDal;

  async function muatKunjungan(kunjunganId: string) {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return kunjungan;
  }

  async function cariCatatan(kunjunganId: string, itemId: string): Promise<CpptEntity | null> {
    const catatan = await dal.findById(itemId);
    return catatan && catatan.kunjunganId === kunjunganId && !catatan.deletedAt ? catatan : null;
  }

  async function muatCatatan(kunjunganId: string, itemId: string): Promise<CpptEntity> {
    const catatan = await cariCatatan(kunjunganId, itemId);
    if (!catatan) throw Errors.notFound("Catatan CPPT tidak ditemukan");
    return catatan;
  }

  async function muatCatatanSendiri(kunjunganId: string, itemId: string, actor: Actor, aksi: "mengubah" | "menghapus") {
    const catatan = await muatCatatan(kunjunganId, itemId);
    if (!ditulisOleh(catatan, actor.userId)) {
      throw Errors.forbidden(`Hanya penulisnya yang dapat ${aksi} catatan ini`);
    }
    return catatan;
  }

  const muatUlang = async (kunjunganId: string, itemId: string): Promise<CpptEntryDTO> =>
    keEntryDTO(await muatCatatan(kunjunganId, itemId));

  async function get(kunjunganId: string): Promise<CpptDTO> {
    await muatKunjungan(kunjunganId);
    const catatan = await dal.list(kunjunganId);
    return { kunjunganId, entries: catatan.map(keEntryDTO) };
  }

  async function riwayat(kunjunganId: string, itemId: string): Promise<CpptRiwayatDTO[]> {
    await muatCatatan(kunjunganId, itemId);
    return (await dal.listRiwayat(itemId)).map(keRiwayatDTO);
  }

  async function add(kunjunganId: string, isi: CpptItemInput, actor: Actor, permintaanId?: string): Promise<CpptEntryDTO> {
    const { unit } = await muatKunjungan(kunjunganId);
    pastikanLengkap(isi);
    const pencatat = await muatPencatat(actor);

    const catatan = await simpanSekali(
      () => dal.create({
        id: permintaanId,
        kunjunganId,
        profesi: profesiPenulis(pencatat.profesi, actor.roles),
        penulis: pencatat.nama,
        ...kolomIsi(isi),
        verified: wajibVerifikasi(unit, isi.jenisCatatan) ? false : null,
        flagged: false,
        waktuCatatan: clock.now(),
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }),
      async () => {
        const tersimpan = permintaanId ? await cariCatatan(kunjunganId, permintaanId) : null;
        return tersimpan && ditulisOleh(tersimpan, actor.userId) ? tersimpan : null;
      },
    );
    return keEntryDTO(catatan);
  }

  async function update(
    kunjunganId: string,
    itemId: string,
    { expectedVersion, ...perubahan }: CpptItemUpdate,
    actor: Actor,
  ): Promise<CpptEntryDTO> {
    const { unit } = await muatKunjungan(kunjunganId);
    const lama = await muatCatatanSendiri(kunjunganId, itemId, actor, "mengubah");
    if (lama.version !== expectedVersion) throw Errors.conflictVersion(SUDAH_BERUBAH);

    const isiLama = bacaIsi(lama);
    const isi = pasangPerubahanIsi(isiLama, perubahan);
    pastikanLengkap(isi);
    const kolom = kolomIsi(isi);
    if (isiSama(kolom, kolomIsi(isiLama))) return keEntryDTO(lama);

    const perluVerifikasi = lama.verified !== null || wajibVerifikasi(unit, isi.jenisCatatan);
    const diubahNama = await resolveActorNama(actor);
    await transaction(async (tx) => {
      const terpasang = await dal.ubahBilaVersi(itemId, expectedVersion, {
        ...kolom,
        verified: perluVerifikasi ? false : null,
        verifiedBy: null,
        verifiedByUserId: null,
        verifiedAt: null,
      }, tx);
      if (!terpasang) throw Errors.conflictVersion(SUDAH_BERUBAH);
      await dal.catatRiwayat({
        cpptId: itemId,
        versi: lama.version,
        isi: isiLama,
        verifiedBy: lama.verifiedBy,
        verifiedAt: lama.verifiedAt,
        diubahOleh: actor.userId,
        diubahNama,
        diubahPada: clock.now(),
      }, tx);
    });
    return muatUlang(kunjunganId, itemId);
  }

  async function verify(
    kunjunganId: string,
    itemId: string,
    { expectedVersion }: CpptVerifikasiInput,
    actor: Actor,
  ): Promise<CpptEntryDTO> {
    if (!bisaVerifikasi(actor.roles)) throw Errors.forbidden("Verifikasi catatan hanya oleh dokter");
    const catatan = await muatCatatan(kunjunganId, itemId);
    if (catatan.verified === null) throw Errors.validation("Catatan ini tidak memerlukan verifikasi dokter");
    if (catatan.verified) throw Errors.conflict(`Catatan ini sudah diverifikasi oleh ${catatan.verifiedBy ?? "dokter lain"}`);

    const terpasang = await dal.ubahBilaVersi(itemId, expectedVersion, {
      verified: true,
      verifiedBy: await resolveActorNama(actor),
      verifiedByUserId: actor.userId,
      verifiedAt: clock.now(),
    });
    if (!terpasang) throw Errors.conflictVersion(SUDAH_BERUBAH);
    return muatUlang(kunjunganId, itemId);
  }

  async function flag(kunjunganId: string, itemId: string, flagged: boolean): Promise<CpptEntryDTO> {
    await muatCatatan(kunjunganId, itemId);
    await dal.tandai(itemId, flagged);
    return muatUlang(kunjunganId, itemId);
  }

  async function remove(kunjunganId: string, itemId: string, actor: Actor): Promise<void> {
    await muatCatatanSendiri(kunjunganId, itemId, actor, "menghapus");
    await dal.softDelete(itemId);
  }

  return { get, riwayat, add, update, verify, flag, remove };
}

export const cpptService = makeCpptService();
