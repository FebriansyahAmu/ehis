import * as defaultDal from "@/lib/dal/mar/marDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { resolveActorNama } from "@/lib/services/actorName";
import { systemClock, type Clock } from "@/lib/core/clock";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatPemberian, kunciDosis } from "@/lib/mar/jadwalMar";
import { rsJamDinding } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type { MarEntryEntity } from "@/lib/dal/mar/marDal";
import {
  type MarEntryInput, type MarDTO, type MarObatDTO, type MarEntryDTO,
  type MarShift, type MarStatus,
} from "@/lib/schemas/mar/mar";

type Dal = typeof defaultDal;

type ResepItemRow = Awaited<ReturnType<typeof resepDal.listByKunjungan>>[number]["items"][number] & { dipesan: string };

function asShift(v: string): MarShift { return v === "Siang" || v === "Malam" ? v : "Pagi"; }

function asStatus(v: string): MarStatus {
  return v === "Ditunda" || v === "Ditolak" || v === "TidakTersedia" ? v : "Diberikan";
}

function toObatDTO(i: ResepItemRow): MarObatDTO {
  return {
    id: i.id,
    namaObat: i.namaObat,
    dosis: i.dosis ?? "",
    rute: i.rute ?? "",
    signa: i.signa ?? "",
    kategori: i.kategori,
    isHAM: i.isHAM,
    dipesan: i.dipesan,
    aktif: true, // order batal sudah tereksklusi
  };
}

function toEntryDTO(e: MarEntryEntity): MarEntryDTO {
  return {
    id: e.id,
    resepItemId: e.resepItemId,
    tanggal: e.tanggal,
    shift: asShift(e.shift),
    jadwal: e.jadwal,
    status: asStatus(e.status),
    waktuPemberian: e.waktuPemberian ?? undefined,
    perawat: e.perawat || undefined,
    perawat2: e.perawat2 || undefined,
    catatan: e.catatan || undefined,
  };
}

export function makeMarService(deps: { dal?: Dal; clock?: Clock } = {}) {
  const dal = deps.dal ?? defaultDal;
  const clock = deps.clock ?? systemClock;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function listResepItems(kunjunganId: string): Promise<ResepItemRow[]> {
    const orders = await resepDal.listByKunjungan(kunjunganId);
    return orders
      .filter((o) => o.status !== "Dibatalkan" && !o.isObatPulang)
      .flatMap((o) => o.items.map((i) => ({ ...i, dipesan: rsJamDinding(o.createdAt) })));
  }

  async function get(kunjunganId: string, _actor: Actor): Promise<MarDTO> {
    await assertKunjungan(kunjunganId);
    const [items, rows] = await Promise.all([
      listResepItems(kunjunganId),
      dal.listEntries(kunjunganId),
    ]);
    const terakhir = new Map(rows.map(toEntryDTO).map((e) => [kunciDosis(e), e]));
    return { kini: rsJamDinding(clock.now()), items: items.map(toObatDTO), entries: [...terakhir.values()] };
  }

  async function addEntry(
    kunjunganId: string, input: MarEntryInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<MarEntryDTO> {
    await assertKunjungan(kunjunganId);
    const item = (await listResepItems(kunjunganId)).find((i) => i.id === input.resepItemId);
    if (!item) throw Errors.notFound("Obat tidak ditemukan pada resep kunjungan ini");
    const galat = galatPemberian(input, { signa: item.signa ?? "", dipesan: item.dipesan }, rsJamDinding(clock.now()));
    if (galat) throw Errors.validation(galat);
    const perawat = await resolveActorNama(actor);
    if (item.isHAM && input.status === "Diberikan") {
      if (!input.perawat2) throw Errors.validation("Obat High Alert wajib diverifikasi perawat ke-2 saat pemberian");
      if (input.perawat2.toLowerCase() === perawat.trim().toLowerCase()) {
        throw Errors.validation("Verifikator kedua harus orang yang berbeda");
      }
    }
    const dosis = { kunjunganId, resepItemId: item.id, tanggal: input.tanggal, shift: input.shift, jadwal: input.jadwal };
    return transaction(async (tx) => {
      await kunjunganDal.kunci(kunjunganId, tx);
      const terakhir = await dal.entriTerakhir(dosis, tx);
      if (terakhir && terakhir.id === permintaanId) return toEntryDTO(terakhir);
      if (terakhir && terakhir.id !== input.menggantikan) {
        throw Errors.conflict(`Pukul ${input.jadwal} sudah dicatat oleh ${terakhir.perawat}. Buka catatan itu bila ingin mengubahnya.`);
      }
      return toEntryDTO(await dal.createEntry({
        ...dosis,
        id: permintaanId,
        namaObat: item.namaObat,
        dosis: item.dosis ?? "",
        rute: item.rute ?? "",
        status: input.status,
        waktuPemberian: input.status === "Diberikan" ? input.waktuPemberian ?? null : null,
        perawat,
        perawat2: input.perawat2 ?? "",
        catatan: input.catatan ?? "",
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx));
    });
  }

  return { get, addEntry };
}

export const marService = makeMarService();
