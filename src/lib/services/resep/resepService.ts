// resepService — tab Resep Pasien (order obat per kunjungan → depo Farmasi). Create order
// (header + items, append-only) + list per kunjungan + worklist Farmasi (lintas-kunjungan).

import { randomUUID } from "node:crypto";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as marDal from "@/lib/dal/mar/marDal";
import { bisaMenandatangani } from "@/lib/auth/penandaTangan";
import { resolveActorNama } from "@/lib/services/actorName";
import { depoOrder } from "@/lib/services/order/depoOrder";
import { simpanOrder } from "@/lib/services/order/simpanOrder";
import { katalogOrderService } from "@/lib/services/tarif/katalogOrderService";
import { muatPenilaiBatas, penilaiBatas } from "@/lib/services/obat/batasObatService";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import { antreanKunjunganService } from "@/lib/services/antrean/antreanKunjunganService";
import { systemClock, type Clock } from "@/lib/core/clock";
import { transaction, type Tx } from "@/lib/db/prisma";
import { rsKodeHari } from "@/lib/time/rsTime";
import { Errors } from "@/lib/errors/appError";
import { dirawatInap } from "@/lib/kunjungan/areaRawat";
import { kategoriGolongan } from "@/lib/obat/golongan";
import { resepBerlaku } from "@/lib/resep/henti";
import { belumDipilih, obatMasihBerjalan } from "@/lib/resep/obatGanda";
import { statusBisaDibatalkan } from "@/lib/resep/pembatalan";
import type { Actor } from "@/lib/auth/actor";
import type {
  ObatGandaDTO, ResepOrderInput, ResepOrderDTO,
} from "@/lib/schemas/resep/resep";
import type { CreateResepOrderData } from "@/lib/dal/resep/resepDal";
import { hentikanDalam } from "./hentiObat";
import { toResepDTO } from "./resepDto";

type Dal = typeof defaultDal;

/** Serial TTE (di-encode jadi barcode di resep). Format: TTE-<YYMMDD>-<8 heks>. Mock always-success. */
function makeTteToken(now: Date): string {
  return `TTE-${rsKodeHari(now)}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export function makeResepService(deps: { dal?: Dal; clock?: Clock } = {}) {
  const dal = deps.dal ?? defaultDal;
  const clock = deps.clock ?? systemClock;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function list(kunjunganId: string, _actor: Actor): Promise<ResepOrderDTO[]> {
    const kunjungan = await assertKunjungan(kunjunganId);
    const [rows, diberikan] = await Promise.all([dal.listByKunjungan(kunjunganId), marDal.itemDiberikan(kunjunganId)]);
    const batas = dirawatInap(kunjungan) ? await penilaiBatas(rows.flatMap((o) => o.items.map((i) => i.kodeObat))) : undefined;
    return rows.map((o) => toResepDTO(o, { diberikan, batas }));
  }

  async function selesaikanGanda(
    tx: Tx, { kunjunganId, id, penulis }: CreateResepOrderData, { items, ganda }: ResepOrderInput, actor: Actor,
  ): Promise<void> {
    if (ganda.some((g) => g.pilihan === "Ganti") && !bisaMenandatangani(actor)) {
      throw Errors.forbidden("Obat yang masih berjalan hanya bisa diganti oleh dokter");
    }
    await kunjunganDal.kunci(kunjunganId, tx);
    const kodeBaru = items.map((i) => i.kodeObat);
    const [resep, acuan] = await Promise.all([dal.listByKunjungan(kunjunganId, tx), acuanObatService.peta(kodeBaru, tx)]);
    const nilaiBatas = await muatPenilaiBatas(acuan, tx);
    const kini = clock.now();
    const berjalan = obatMasihBerjalan(resep.filter((o) => o.id !== id), kodeBaru).filter(({ order, item }) => {
      const batas = nilaiBatas(item, order.createdAt);
      return !batas?.otomatis || batas.sampai > kini;
    });
    const perluDipilih = belumDipilih(berjalan, ganda);
    if (perluDipilih.length > 0) {
      const daftar: ObatGandaDTO[] = perluDipilih.map(({ order, item }) => ({
        itemId: item.id,
        namaObat: item.namaObat,
        dosis: item.dosis,
        signa: item.signa,
        dipesan: order.createdAt.toISOString(),
        penulis: order.penulis,
      }));
      throw Errors.conflict(`${daftar[0].namaObat} masih berjalan dari resep sebelumnya. Pilih apakah yang lama diganti atau keduanya dipakai`, { ganda: daftar });
    }
    const pemberi = { sumber: "Langsung", dokter: penulis, dokterPegawaiId: actor.pegawaiId, pencatat: penulis } as const;
    for (const { order, item } of berjalan.filter((b) => ganda.some((g) => g.itemId === b.item.id && g.pilihan === "Ganti"))) {
      const terkunci = await dal.kunci(order.id, kunjunganId, tx);
      const obat = terkunci?.items.find((i) => i.id === item.id);
      if (terkunci && obat) await hentikanDalam(tx, terkunci, obat, { alasan: "GantiObat" }, pemberi, actor, kini);
    }
  }

  async function create(
    kunjunganId: string,
    input: ResepOrderInput,
    actor: Actor,
    permintaanId?: string,
  ): Promise<ResepOrderDTO> {
    const k = await assertKunjungan(kunjunganId);
    if (input.items.length === 0) throw Errors.validation("Resep minimal berisi 1 obat");
    // RJ/Poli → langsung worklist (resepsi = antrean fisik). IGD/RI → "Menunggu" (perlu diterima Farmasi dulu).
    const statusAwal = k.unit === "RawatJalan" ? "Diterima" : "Menunggu";
    const [depo, penulis, obat] = await Promise.all([
      depoOrder(input.depoKode),
      resolveActorNama(actor),
      katalogOrderService.obat(input.items.map((it) => it.kodeObat)),
    ]);
    const signedAt = clock.now();
    const tandaTangan = bisaMenandatangani(actor)
      ? { tteToken: makeTteToken(signedAt), tteSignedBy: penulis, tteSignedAt: signedAt }
      : { tteToken: null, tteSignedBy: null, tteSignedAt: null };
    const data: CreateResepOrderData = {
      id: permintaanId,
      kunjunganId,
      ...depo,
      catatan: input.catatan ?? null,
      kondisiGinjal: input.kondisiGinjal ?? null,
      kondisiMenyusui: input.kondisiMenyusui ?? null,
      kondisiKehamilan: input.kondisiKehamilan ?? null,
      prioritas: input.prioritas,
      status: statusAwal,
      isObatPulang: input.isObatPulang,
      penulis,
      penulisKontak: input.penulisKontak ?? null,
      ...tandaTangan,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
      items: input.items.map((it) => {
        const asli = obat(it.kodeObat, it.namaObat);
        return {
          kodeObat: it.kodeObat,
          namaObat: asli?.nama ?? it.namaObat,
          bzaKode: it.bzaKode ?? null,
          dosis: it.dosis ?? null,
          dosisSekali: it.dosisSekali ?? null,
          signa: it.signa ?? null,
          jumlah: it.jumlah,
          rute: it.rute ?? null,
          aturanPakai: it.aturanPakai ?? null,
          kategori: asli ? kategoriGolongan(asli.golongan) : it.kategori,
          durasiHari: it.durasiHari,
          keterangan: it.keterangan ?? null,
          isHAM: it.isHAM || !!asli?.isHAM,
          harga: asli?.harga ?? null,
        };
      }),
    };
    const simpan = () => transaction(async (tx) => {
      if (k.unit === "RawatInap" && !input.isObatPulang) await selesaikanGanda(tx, data, input, actor);
      const order = await dal.create(data, tx);
      await antreanKunjunganService.ikutiResep(kunjunganId, actor, tx);
      return order;
    });
    return toResepDTO(await simpanOrder(simpan, dal.findById, { permintaanId, kunjunganId, actor }));
  }

  /** Terima order (Farmasi) — non-Poli "Menunggu" → "Diterima" → masuk worklist. Lintas-kunjungan
   *  (penunjang berdiri-sendiri, bukan careUnit). Guard atomik: hanya status "Menunggu". */
  async function receive(resepId: string, _actor: Actor): Promise<ResepOrderDTO> {
    const order = await dal.findById(resepId);
    if (!order || order.deletedAt) throw Errors.notFound("Order resep tidak ditemukan");
    if (order.status !== "Menunggu") throw Errors.conflict("Order sudah diterima / diproses Farmasi");
    const n = await dal.receive(resepId);
    if (n === 0) throw Errors.conflict("Order sudah diterima / diproses Farmasi");
    const fresh = await dal.findById(resepId);
    return toResepDTO(fresh!);
  }

  async function cancel(kunjunganId: string, resepId: string, actor: Actor): Promise<ResepOrderDTO> {
    const { unit } = await assertKunjungan(kunjunganId);
    const order = await dal.findById(resepId);
    if (!order || order.kunjunganId !== kunjunganId || order.deletedAt) throw Errors.notFound("Order resep tidak ditemukan");
    const bisaDibatalkan = statusBisaDibatalkan(unit);
    if (!bisaDibatalkan.includes(order.status)) {
      throw Errors.conflict("Resep ini sudah dikerjakan Farmasi, jadi tidak bisa dibatalkan. Hubungi Farmasi");
    }
    await transaction(async (tx) => {
      await kunjunganDal.kunci(kunjunganId, tx);
      const diberikan = await marDal.itemDiberikan(kunjunganId, tx);
      if (resepBerlaku(order.status) && order.items.some((i) => diberikan.has(i.id))) {
        throw Errors.conflict("Sebagian obat di resep ini sudah diberikan ke pasien, jadi resepnya tetap tersimpan. Hentikan obat yang tidak dilanjutkan");
      }
      const n = await dal.cancel(resepId, kunjunganId, bisaDibatalkan, tx);
      if (n === 0) throw Errors.conflict("Resep ini baru saja dikerjakan Farmasi. Muat ulang untuk melihat statusnya");
      await antreanKunjunganService.ikutiResep(kunjunganId, actor, tx);
    });
    const fresh = await dal.findById(resepId);
    return toResepDTO(fresh!);
  }

  return { list, create, receive, cancel };
}

export const resepService = makeResepService();
