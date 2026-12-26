// labOrderService — tab Order Lab (order pemeriksaan lab per kunjungan → Laboratorium). Create order
// (header + items, append-only) + list per kunjungan + worklist Lab (lintas-kunjungan) + receive/cancel.

import * as defaultDal from "@/lib/dal/lab/labOrderDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { labRoster, assertActorAssignedToLab } from "@/lib/services/lab/labAssignment";
import { resolveActorNama } from "@/lib/services/actorName";
import { muatNamaDpjp } from "@/lib/services/dokterKunjungan/namaDpjp";
import { simpanOrder } from "@/lib/services/order/simpanOrder";
import { katalogOrderService } from "@/lib/services/tarif/katalogOrderService";
import { Errors } from "@/lib/errors/appError";
import { systemClock, type Clock } from "@/lib/core/clock";
import { rsDayKey, rsStartOfDay } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type {
  LabOrderInput, LabOrderDTO, LabOrderItemDTO, LabOrderWorklistDTO, LabWorklistQuery, LabPetugasDTO,
  LabHasilRingkasDTO, JenisOrderLab,
} from "@/lib/schemas/lab/labOrder";
import type { LabOrderEntity, LabOrderWorklistEntity } from "@/lib/dal/lab/labOrderDal";

type Dal = typeof defaultDal;
type ItemEntity = LabOrderEntity["items"][number];

function toItemDTO(i: ItemEntity): LabOrderItemDTO {
  return {
    id: i.id,
    labTestId: i.labTestId ?? null,
    kodeTes: i.kodeTes,
    namaTes: i.namaTes,
    kategori: i.kategori,
    waktuTunggu: i.waktuTunggu ?? null,
    harga: i.harga ?? null,
  };
}

export function toDTO(o: LabOrderEntity): LabOrderDTO {
  return {
    id: o.id,
    kunjunganId: o.kunjunganId,
    labKode: o.labKode ?? null,
    labNama: o.labNama,
    catatan: o.catatan ?? null,
    prioritas: o.prioritas,
    status: o.status,
    penulis: o.penulis,
    penulisKontak: o.penulisKontak ?? null,
    items: o.items.map(toItemDTO),
    createdAt: o.createdAt.toISOString(),
    diterimaAt: o.diterimaAt ? o.diterimaAt.toISOString() : null,
    diterimaOleh: o.diterimaOleh ?? null,
    jenis: o.jenis as JenisOrderLab,
    tambahanDariId: o.tambahanDariId,
    peminta: o.peminta,
  };
}

/** enum KunjunganUnit → label FE worklist Lab (selaras UNIT_FE_LABEL resepService). */
const UNIT_FE_LABEL: Record<string, string> = { IGD: "IGD", RawatJalan: "Rawat Jalan", RawatInap: "Rawat Inap" };
function unitToFe(unit: string): string {
  return UNIT_FE_LABEL[unit] ?? unit;
}

/** criticalNotifs JSONB (array snapshot) → jumlah notifikasi yang belum dikonfirmasi ke dokter. */
function hitungBelumKonfirmasi(json: unknown): number {
  if (!Array.isArray(json)) return 0;
  return json.filter((n) => n && typeof n === "object" && (n as { confirmed?: unknown }).confirmed !== true).length;
}

function toHasilRingkas(o: LabOrderWorklistEntity): LabHasilRingkasDTO | null {
  const r = o.results[0];
  if (!r) return null;
  return {
    at: r.createdAt.toISOString(),
    analis: r.analis,
    validatedAt: r.validatedAt ? r.validatedAt.toISOString() : null,
    validator: r.validator ?? null,
    kritis: r.values.length,
    kritisBelumKonfirmasi: hitungBelumKonfirmasi(r.criticalNotifs),
  };
}

function toWorklistDTO(o: LabOrderWorklistEntity, dpjp: string | null): LabOrderWorklistDTO {
  return {
    ...toDTO(o),
    dpjp,
    hasil: toHasilRingkas(o),
    noOrder: o.kunjungan.noKunjungan,
    noRM: o.kunjungan.pasien.noRm,
    namaPasien: o.kunjungan.pasien.nama,
    tanggalLahir: o.kunjungan.pasien.tanggalLahir ? o.kunjungan.pasien.tanggalLahir.toISOString() : null,
    gender: o.kunjungan.pasien.gender as "L" | "P",
    unit: unitToFe(o.kunjungan.unit),
  };
}

export function makeLabOrderService(deps: { dal?: Dal; clock?: Clock } = {}) {
  const dal = deps.dal ?? defaultDal;
  const clock = deps.clock ?? systemClock;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function list(kunjunganId: string, _actor: Actor): Promise<LabOrderDTO[]> {
    await assertKunjungan(kunjunganId);
    const rows = await dal.listByKunjungan(kunjunganId);
    return rows.map(toDTO);
  }

  async function create(
    kunjunganId: string,
    input: LabOrderInput,
    actor: Actor,
    permintaanId?: string,
  ): Promise<LabOrderDTO> {
    const k = await assertKunjungan(kunjunganId);
    if (input.items.length === 0) throw Errors.validation("Order minimal berisi 1 pemeriksaan");
    // RJ/Poli → langsung worklist (resepsi = antrean fisik). IGD/RI → "Menunggu" (perlu diterima Lab dulu).
    const statusAwal = k.unit === "RawatJalan" ? "Diterima" : "Menunggu";
    const [penulis, tes] = await Promise.all([
      resolveActorNama(actor),
      katalogOrderService.lab(k, input.items.map((it) => it.labTestId)),
    ]);
    const items = input.items.map((it) => {
      const asli = tes(it.labTestId, it.namaTes);
      return {
        labTestId: it.labTestId ?? null,
        kodeTes: asli?.kode ?? it.kodeTes,
        namaTes: asli?.nama ?? it.namaTes,
        kategori: asli?.kategori ?? it.kategori,
        waktuTunggu: it.waktuTunggu ?? null,
        harga: asli?.tarif?.harga ?? null,
      };
    });
    const simpan = () => dal.create({
      id: permintaanId,
      kunjunganId,
      labKode: input.labKode ?? null,
      labNama: input.labNama,
      catatan: input.catatan ?? null,
      prioritas: input.prioritas,
      status: statusAwal,
      penulis,
      penulisKontak: input.penulisKontak ?? null,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
      items,
    });
    return toDTO(await simpanOrder(simpan, dal.findById, { permintaanId, kunjunganId, actor }));
  }

  async function denganDpjp(rows: LabOrderWorklistEntity[]): Promise<LabOrderWorklistDTO[]> {
    const dpjp = await muatNamaDpjp(rows.map((o) => o.kunjungan.dpjpId));
    return rows.map((o) => toWorklistDTO(o, dpjp(o.kunjungan.dpjpId)));
  }

  async function listForLab(query: LabWorklistQuery, _actor: Actor): Promise<LabOrderWorklistDTO[]> {
    // aktif=1 → order berjalan + yang berakhir sejak awal hari ini (zona RS).
    const selesaiSejak = query.aktif ? rsStartOfDay(rsDayKey(clock.now())) ?? undefined : undefined;
    const rows = await dal.listForLab({ labKode: query.labKode, status: query.status, noRM: query.noRM, selesaiSejak });
    return denganDpjp(rows);
  }

  /** Detail satu order utk halaman Lab. Lintas-kunjungan. */
  async function getLabOne(labId: string, _actor: Actor): Promise<LabOrderWorklistDTO> {
    const row = await dal.findByIdWithKunjungan(labId);
    if (!row) throw Errors.notFound("Order lab tidak ditemukan");
    return (await denganDpjp([row]))[0];
  }

  /** Terima order (Lab) — non-Poli "Menunggu" → "Diterima" → masuk worklist. Lintas-kunjungan
   *  (penunjang berdiri-sendiri, bukan careUnit). RBAC di route() + ABAC SDM Assignment: penerima
   *  HARUS ter-assign ke Lab (superuser/global bypass). Guard atomik: hanya status "Menunggu". */
  async function receive(labId: string, actor: Actor): Promise<LabOrderDTO> {
    const order = await dal.findById(labId);
    if (!order || order.deletedAt) throw Errors.notFound("Order lab tidak ditemukan");
    if (order.status !== "Menunggu") throw Errors.conflict("Order sudah diterima / diproses Lab");
    await assertActorAssignedToLab(actor, order.labKode);
    // Stamp penerima = actor login (server-otoritatif) → FHIR Specimen.receivedTime + ReceivedPerson (S6b).
    const n = await dal.receive(labId, {
      diterimaAt: new Date(),
      diterimaOleh: await resolveActorNama(actor),
      diterimaOlehPegawaiId: actor.pegawaiId ?? null,
    });
    if (n === 0) throw Errors.conflict("Order sudah diterima / diproses Lab");
    const fresh = await dal.findById(labId);
    return toDTO(fresh!);
  }

  /**
   * Roster petugas Lab utk satu order — pegawai aktif yang DITUGASKAN (SDM Assignment) ke
   * Location Laboratorium. Dipakai FE: cek penerima (Penerimaan) & analis (Entry Hasil)
   * sudah ter-assign, serta sumber dropdown validator (filter dokter di klien).
   * Order ber-labKode → ruangan spesifik; bila kosong → semua Location tipe Laboratorium.
   */
  async function listPetugas(labId: string, _actor: Actor): Promise<LabPetugasDTO[]> {
    const order = await dal.findById(labId);
    if (!order || order.deletedAt) throw Errors.notFound("Order lab tidak ditemukan");
    return labRoster(order.labKode);
  }

  /** Batalkan order lab (retraksi DPJP) — hanya saat "Menunggu" (Lab belum menerima).
   *  status → Dibatalkan (tetap terlihat di rekam medis sbg audit, hilang dari worklist Lab). */
  async function cancel(kunjunganId: string, labId: string, _actor: Actor): Promise<LabOrderDTO> {
    await assertKunjungan(kunjunganId);
    const order = await dal.findById(labId);
    if (!order || order.kunjunganId !== kunjunganId || order.deletedAt) throw Errors.notFound("Order lab tidak ditemukan");
    if (order.status !== "Menunggu") throw Errors.conflict("Hanya order yang belum diterima Lab yang dapat dibatalkan");
    const n = await dal.cancel(labId, kunjunganId);
    if (n === 0) throw Errors.conflict("Order sudah diproses Lab — tak bisa dibatalkan");
    const fresh = await dal.findById(labId);
    return toDTO(fresh!);
  }

  return { list, create, listForLab, getLabOne, receive, listPetugas, cancel };
}

export const labOrderService = makeLabOrderService();
