// resepService — tab Resep Pasien (order obat per kunjungan → depo Farmasi). Create order
// (header + items, append-only) + list per kunjungan + worklist Farmasi (lintas-kunjungan).

import { randomUUID } from "node:crypto";
import * as defaultDal from "@/lib/dal/resep/resepDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as marDal from "@/lib/dal/mar/marDal";
import { bisaMenandatangani } from "@/lib/auth/penandaTangan";
import { resolveActorNama } from "@/lib/services/actorName";
import {
  listPetugasKedua, pastikanPetugasKedua, PENDAMPING_NARKOTIKA, petugasKeduaWajib, type PetugasKedua,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import type { PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { simpanOrder } from "@/lib/services/order/simpanOrder";
import { katalogOrderService } from "@/lib/services/tarif/katalogOrderService";
import { dispenseService } from "@/lib/services/inventory/dispenseService";
import * as fhirOutbox from "@/lib/services/fhir/outboxEnqueue";
import { antreanKunjunganService } from "@/lib/services/antrean/antreanKunjunganService";
import { systemClock, type Clock } from "@/lib/core/clock";
import { transaction } from "@/lib/db/prisma";
import { rsDayKey, rsKodeHari, rsStartOfDay } from "@/lib/time/rsTime";
import { Errors } from "@/lib/errors/appError";
import { kategoriGolongan, narkotikaPsikotropika } from "@/lib/obat/golongan";
import { resepBerlaku } from "@/lib/resep/henti";
import { statusBisaDibatalkan } from "@/lib/resep/pembatalan";
import type { Actor } from "@/lib/auth/actor";
import type {
  ResepOrderInput, ResepOrderDTO, ResepOrderFarmasiDTO, FarmasiResepQuery, FarmasiTelaahInput, FarmasiDispensingInput,
} from "@/lib/schemas/resep/resep";
import type { CreateResepOrderData, ResepOrderEntity } from "@/lib/dal/resep/resepDal";
import { toResepDTO, toResepFarmasiDTO } from "./resepDto";

type Dal = typeof defaultDal;

/** Serial TTE (di-encode jadi barcode di resep). Format: TTE-<YYMMDD>-<8 heks>. Mock always-success. */
function makeTteToken(now: Date): string {
  return `TTE-${rsKodeHari(now)}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

type ObatResep = ResepOrderEntity["items"][number];

function pastikanObatSama(berlaku: ObatResep[], itemIds: string[]): void {
  const diperiksa = new Set(itemIds);
  if (berlaku.length === diperiksa.size && berlaku.every((i) => diperiksa.has(i.id))) return;
  throw Errors.conflict("Dokter baru saja mengubah obat di resep ini. Periksa lagi daftar obatnya sebelum diserahkan");
}

function pastikanCekGanda(berlaku: ObatResep[], selesai: boolean | undefined, pendamping: PetugasKedua | null): void {
  if (!berlaku.some((i) => narkotikaPsikotropika(i.kategori))) return;
  if (!pendamping) throw petugasKeduaWajib(PENDAMPING_NARKOTIKA, "penyerahan narkotika dan psikotropika");
  if (!selesai) throw Errors.validation("Cek ganda narkotika dan psikotropika belum dinyatakan selesai");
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
    await assertKunjungan(kunjunganId);
    const [rows, diberikan] = await Promise.all([dal.listByKunjungan(kunjunganId), marDal.itemDiberikan(kunjunganId)]);
    return rows.map((o) => toResepDTO(o, diberikan));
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
    const [penulis, obat] = await Promise.all([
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
      depoKode: input.depoKode ?? null,
      depoNama: input.depoNama,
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
      const order = await dal.create(data, tx);
      await antreanKunjunganService.ikutiResep(kunjunganId, actor, tx);
      return order;
    });
    return toResepDTO(await simpanOrder(simpan, dal.findById, { permintaanId, kunjunganId, actor }));
  }

  async function listForFarmasi(
    query: FarmasiResepQuery,
    _actor: Actor,
  ): Promise<ResepOrderFarmasiDTO[]> {
    const selesaiSejak = query.aktif ? rsStartOfDay(rsDayKey(clock.now())) ?? undefined : undefined;
    const rows = await dal.listForFarmasi({ depoKode: query.depoKode, status: query.status, noRM: query.noRM, selesaiSejak });
    return rows.map(toResepFarmasiDTO);
  }

  /** Detail satu order utk halaman Farmasi (telaah/dispensing). Lintas-kunjungan. */
  async function getFarmasiOne(resepId: string, _actor: Actor): Promise<ResepOrderFarmasiDTO> {
    const row = await dal.findByIdWithKunjungan(resepId);
    if (!row) throw Errors.notFound("Order resep tidak ditemukan");
    return toResepFarmasiDTO(row);
  }

  async function listPendamping(resepId: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
    const order = await dal.findById(resepId);
    if (!order || order.deletedAt) throw Errors.notFound("Order resep tidak ditemukan");
    return listPetugasKedua(PENDAMPING_NARKOTIKA, actor, { kode: order.depoKode });
  }

  async function freshFarmasi(resepId: string): Promise<ResepOrderFarmasiDTO> {
    const row = await dal.findByIdWithKunjungan(resepId);
    if (!row) throw Errors.notFound("Order resep tidak ditemukan");
    return toResepFarmasiDTO(row);
  }

  /** Telaah / pengkajian resep (Apoteker, PMK 72/2016 · QuestionnaireResponse-ready):
   *  "Diterima" → "Ditelaah" (Disetujui) | "Dikembalikan" (ditolak). Persist snapshot telaah
   *  (answers + lulus per-aspek + keputusan) + transisi status ATOMIK (1 transaksi). Guard status. */
  async function catatTelaah(
    resepId: string, input: FarmasiTelaahInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<ResepOrderFarmasiDTO> {
    const order = await dal.findById(resepId);
    if (!order || order.deletedAt) throw Errors.notFound("Order resep tidak ditemukan");
    if (order.status !== "Diterima") throw Errors.conflict("Telaah hanya untuk order yang sudah diterima Farmasi");
    if (input.result === "Dikembalikan" && !input.alasanKembali) {
      throw Errors.validation("Alasan pengembalian wajib diisi");
    }
    const apoteker = await resolveActorNama(actor);
    const to = input.result === "Disetujui" ? "Ditelaah" : "Dikembalikan";
    await transaction(async (tx) => {
      const n = await dal.transition(resepId, ["Diterima"], to, tx);
      if (n === 0) throw Errors.conflict("Status order berubah — muat ulang");
      await dal.createTelaah({
        id: permintaanId,
        resepOrderId: resepId,
        kunjunganId: order.kunjunganId,
        hasil: input.result,
        alasanKembali: input.alasanKembali ?? null,
        catatan: input.catatan ?? null,
        lulusAdministrasi: input.lulusAdministrasi,
        lulusFarmasetik: input.lulusFarmasetik,
        lulusKlinis: input.lulusKlinis,
        answers: input.answers,
        substitusi: input.substitusi ?? null,
        justifikasiNonFormularium: input.justifikasiNonFormularium ?? null,
        lasaKonfirmasi: input.lasaKonfirmasi ?? null,
        apoteker,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
      await antreanKunjunganService.ikutiResep(order.kunjunganId, actor, tx);
    });
    return freshFarmasi(resepId);
  }

  async function telaah(
    resepId: string, input: FarmasiTelaahInput, actor: Actor, permintaanId?: string,
  ): Promise<ResepOrderFarmasiDTO> {
    return simpanKiriman(
      () => catatTelaah(resepId, input, actor, permintaanId),
      async () => (await kirimanMilik(permintaanId, actor, (id) => dal.findKirimanTelaah(id, resepId))) && freshFarmasi(resepId),
    );
  }

  /** Dispensing & serah (Apoteker, SNARS PKPO 5/6 · MedicationDispense-ready):
   *  "Ditelaah" → "Selesai" (obat disiapkan + diserahkan). Persist snapshot dispensing
   *  (edukasi + label + double-check NAR/PSI + apoteker) + transisi status ATOMIK. Guard status. */
  async function catatDispensing(
    resepId: string, input: FarmasiDispensingInput, actor: Actor, permintaanId: string | undefined,
  ): Promise<ResepOrderFarmasiDTO> {
    const order = await dal.findById(resepId);
    if (!order || order.deletedAt) throw Errors.notFound("Order resep tidak ditemukan");
    if (order.status !== "Ditelaah") throw Errors.conflict("Dispensing hanya untuk order yang sudah ditelaah & disetujui");
    const [apoteker, pendamping] = await Promise.all([
      resolveActorNama(actor),
      input.petugas2NarId ? pastikanPetugasKedua(input.petugas2NarId, PENDAMPING_NARKOTIKA, actor) : null,
    ]);
    const diserahkan = await transaction(async (tx) => {
      const n = await dal.transition(resepId, ["Ditelaah"], "Selesai", tx);
      if (n === 0) throw Errors.conflict("Status order berubah — muat ulang");
      const berlaku = ((await dal.findById(resepId, tx))?.items ?? []).filter((i) => !i.dihentikanAt);
      pastikanObatSama(berlaku, input.itemIds);
      pastikanCekGanda(berlaku, input.narDoubleCheck, pendamping);
      await dal.createDispensing({
        id: permintaanId,
        resepOrderId: resepId,
        kunjunganId: order.kunjunganId,
        edukasi: input.edukasi,
        semuaLabelDicetak: input.semuaLabelDicetak,
        lasaKonfirmasi: input.lasaKonfirmasi ?? null,
        petugas2Nar: pendamping?.nama ?? null,
        petugas2NarPegawaiId: pendamping?.pegawaiId ?? null,
        narDoubleCheck: input.narDoubleCheck ?? null,
        apoteker,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      }, tx);
      // SatuSehat (FH5/R4): MedicationRequest+Dispense ikut job sinkron kunjungan (outbox).
      await fhirOutbox.enqueueEncounterSync(order.kunjunganId, "dispense", tx);
      await antreanKunjunganService.ikutiResep(order.kunjunganId, actor, tx);
      return berlaku;
    });
    // Pengeluaran stok (OUT) dari depo atas obat yang diserahkan — best-effort, NON-BLOCKING (dispensing
    // sudah commit; stok kurang/tak ada tak menggagalkannya). Obat di-resolve by kode, lokasi by depoKode.
    await dispenseService.dispenseOut({
      locationKode: order.depoKode,
      lines: diserahkan.map((it) => ({ itemJenis: "Obat" as const, kode: it.kodeObat, qty: it.jumlah })),
      refType: "RESEP_DISPENSING",
      refNo: resepId,
      refId: resepId,
      petugas: apoteker,
      actorId: actor.userId,
    });
    return freshFarmasi(resepId);
  }

  async function dispensing(
    resepId: string, input: FarmasiDispensingInput, actor: Actor, permintaanId?: string,
  ): Promise<ResepOrderFarmasiDTO> {
    return simpanKiriman(
      () => catatDispensing(resepId, input, actor, permintaanId),
      async () => (await kirimanMilik(permintaanId, actor, (id) => dal.findKirimanDispensing(id, resepId))) && freshFarmasi(resepId),
    );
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

  return { list, create, listForFarmasi, getFarmasiOne, listPendamping, receive, telaah, dispensing, cancel };
}

export const resepService = makeResepService();
