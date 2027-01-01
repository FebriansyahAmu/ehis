// serahTerimaService — tab Serah Terima Shift (handover keperawatan SBAR, closed-loop).

import * as defaultDal from "@/lib/dal/serahTerima/serahTerimaDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { transaction } from "@/lib/db/prisma";
import { resolveActorNama } from "@/lib/services/actorName";
import { ringkasResusitasi } from "@/lib/services/batasTerapi/statusBerlaku";
import { Errors } from "@/lib/errors/appError";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "@/lib/services/kiriman/simpanKiriman";
import { rsJam } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type { SerahTerimaEntity } from "@/lib/dal/serahTerima/serahTerimaDal";
import {
  type SerahTerimaInput,
  type SerahTerimaDTO,
} from "@/lib/schemas/serahTerima/serahTerima";

type Dal = typeof defaultDal;

function toDTO(e: SerahTerimaEntity): SerahTerimaDTO {
  return {
    id: e.id,
    tanggal: e.tanggal,
    shift: e.shift as SerahTerimaDTO["shift"],
    jamSerahTerima: e.jamSerahTerima,
    perawatKeluar: e.perawatKeluar,
    perawatMasuk: e.perawatMasuk,
    jamTerima: e.jamTerima ?? undefined,
    situation: e.situation,
    background: e.background,
    assessment: e.assessment,
    recommendation: e.recommendation,
    statusResusitasi: (e.statusResusitasi ?? undefined) as SerahTerimaDTO["statusResusitasi"],
  };
}

export function makeSerahTerimaService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function assertMilik(kunjunganId: string, itemId: string): Promise<SerahTerimaEntity> {
    const item = await dal.findById(itemId);
    if (!item || item.kunjunganId !== kunjunganId || item.deletedAt) {
      throw Errors.notFound("Serah terima tidak ditemukan");
    }
    return item;
  }

  // GET — daftar serah terima aktif per kunjungan (urut buat).
  async function list(kunjunganId: string, _actor: Actor): Promise<SerahTerimaDTO[]> {
    await assertKunjungan(kunjunganId);
    const rows = await dal.list(kunjunganId);
    return rows.map(toDTO);
  }

  async function catat(
    kunjunganId: string, input: SerahTerimaInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<SerahTerimaEntity> {
    await assertKunjungan(kunjunganId);
    const perawatKeluar = await resolveActorNama(actor);
    return transaction(async (tx) => {
      await kunjunganDal.kunci(kunjunganId, tx);
      const lain = await dal.findShift(kunjunganId, input.tanggal, input.shift, tx);
      if (lain) throw Errors.conflict(`Serah terima shift ${input.shift} sudah diisi oleh ${lain.perawatKeluar}`);
      const { status } = await ringkasResusitasi(kunjunganId, tx);
      return dal.create({
        id: permintaanId,
        kunjunganId,
        tanggal: input.tanggal,
        shift: input.shift,
        jamSerahTerima: input.jamSerahTerima,
        situation: input.situation.trim(),
        background: input.background.trim(),
        assessment: input.assessment.trim(),
        recommendation: input.recommendation.trim(),
        statusResusitasi: status ?? "BelumDitetapkan",
        perawatKeluar,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
    });
  }

  async function add(
    kunjunganId: string, input: SerahTerimaInput, actor: Actor, permintaanId?: string,
  ): Promise<SerahTerimaDTO> {
    return toDTO(await simpanKiriman(
      () => catat(kunjunganId, input, actor, permintaanId),
      async () => tolakTerhapus(await kirimanMilik(permintaanId, actor, (id) => dal.findKiriman(id, kunjunganId)), "Serah terima"),
    ));
  }

  // PATCH — perawat masuk "Terima": stamp penerima + jam (sekali; double-terima ditolak).
  async function receive(
    kunjunganId: string, itemId: string, actor: Actor,
  ): Promise<SerahTerimaDTO> {
    await assertKunjungan(kunjunganId);
    const existing = await assertMilik(kunjunganId, itemId);
    if (existing.perawatMasuk.trim() !== "") {
      throw Errors.forbiddenState("Serah terima sudah diterima");
    }
    const perawatMasuk = await resolveActorNama(actor);
    const now = new Date();
    const count = await dal.receive(itemId, {
      perawatMasuk,
      jamTerima: rsJam(now),
      receivedAt: now,
      receivedByUserId: actor.userId,
      receivedByPegawaiId: actor.pegawaiId,
    });
    if (count === 0) throw Errors.conflict("Serah terima sudah diterima");
    return toDTO(await assertMilik(kunjunganId, itemId));
  }

  // DELETE — soft-delete (entered-in-error, jejak medico-legal).
  async function remove(kunjunganId: string, itemId: string, _actor: Actor): Promise<void> {
    await assertKunjungan(kunjunganId);
    await assertMilik(kunjunganId, itemId);
    await dal.softDelete(itemId);
  }

  return { list, add, receive, remove };
}

export const serahTerimaService = makeSerahTerimaService();
