import type { Actor } from "@/lib/auth/actor";
import { bisaMenandatangani } from "@/lib/auth/penandaTangan";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { halanganHenti, sudahDiserahkan } from "@/lib/resep/henti";
import type { HentiObatInput, HentiObatParams, ResepOrderDTO } from "@/lib/schemas/resep/resep";
import { resolveActorNama } from "@/lib/services/actorName";
import * as fhirOutbox from "@/lib/services/fhir/outboxEnqueue";
import { toResepDTO } from "./resepDto";

export function makeHentiObatService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function hentikan(
    { id: kunjunganId, resepId, itemId }: HentiObatParams, { alasan, catatan }: HentiObatInput, actor: Actor,
  ): Promise<ResepOrderDTO> {
    if (!bisaMenandatangani(actor)) throw Errors.forbidden("Obat hanya bisa dihentikan oleh dokter");
    const oleh = await resolveActorNama(actor);
    return transaction(async (tx) => {
      const order = await dal.kunci(resepId, kunjunganId, tx);
      const obat = order?.items.find((i) => i.id === itemId);
      if (!order || !obat) throw Errors.notFound("Obat tidak ditemukan pada resep kunjungan ini");
      if (obat.dihentikanAt) {
        if (obat.dihentikanUserId === actor.userId && obat.alasanHenti === alasan) return toResepDTO(order);
        throw Errors.conflict(`${obat.namaObat} sudah dihentikan oleh ${obat.dihentikanOleh}`);
      }
      const halangan = halanganHenti({ unit: order.kunjungan.unit, isObatPulang: order.isObatPulang, status: order.status });
      if (halangan) throw Errors.conflict(halangan);

      const sebelumSerah = !sudahDiserahkan(order.status);
      await dal.hentikanItem(itemId, {
        dihentikanAt: clock.now(),
        dihentikanOleh: oleh,
        dihentikanUserId: actor.userId,
        dihentikanPegawaiId: actor.pegawaiId,
        alasanHenti: alasan,
        catatanHenti: catatan ?? null,
        hentiSebelumSerah: sebelumSerah,
      }, tx);
      const sisa = order.items.filter((i) => i.id !== itemId && !i.dihentikanAt);
      if (sebelumSerah && sisa.length === 0) await dal.transition(resepId, [order.status], "Dibatalkan", tx);
      await fhirOutbox.enqueueEncounterSync(kunjunganId, "hentiObat", tx);

      const segar = await dal.findById(resepId, tx);
      if (!segar) throw Errors.notFound("Resep tidak ditemukan");
      return toResepDTO(segar);
    });
  }

  return { hentikan };
}

export const hentiObatService = makeHentiObatService();
