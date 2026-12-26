// asuhanKeperawatanService — tab Keperawatan (asuhan keperawatan SDKI/SLKI/SIKI per kunjungan).
// CRUD: add/edit/verify(co-sign)/hapus(soft) + evaluasi shift (tabel anak AsuhanEvaluasi, append).

import * as defaultDal from "@/lib/dal/keperawatan/asuhanKeperawatanDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { resolveActorNama } from "@/lib/services/actorName";
import { Errors } from "@/lib/errors/appError";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import { transaction } from "@/lib/db/prisma";
import { galatWaktu } from "@/lib/keperawatan/implementasi/aturanImplementasi";
import { parseClientDateTime, rsJam, rsTanggal } from "@/lib/time/rsTime";
import type { Actor } from "@/lib/auth/actor";
import type { AsuhanEntity, UpdateAsuhanData } from "@/lib/dal/keperawatan/asuhanKeperawatanDal";
import {
  type AsuhanKeperawatanInput, type AsuhanKeperawatanUpdate, type EvaluasiInput,
  type AsuhanKeperawatanDTO, type EvaluasiShiftDTO, type StatusLuaranDTO,
} from "@/lib/schemas/keperawatan/asuhanKeperawatan";

type ShiftDTO = "Pagi" | "Siang" | "Malam";
type EvaluasiRow = AsuhanEntity["evaluasiShift"][number];

// Normalisasi input → bentuk simpan (buang baris kosong; default string).
function cleanList(a?: string[]): string[] { return (a ?? []).map((x) => x.trim()).filter(Boolean); }
function cleanData(d?: { subjektif?: string; objektif?: string }) {
  return { subjektif: d?.subjektif ?? "", objektif: d?.objektif ?? "" };
}
function cleanIntervensi(iv?: { observasi?: string[]; terapeutik?: string[]; edukasi?: string[]; kolaborasi?: string[] }) {
  return {
    observasi: cleanList(iv?.observasi), terapeutik: cleanList(iv?.terapeutik),
    edukasi: cleanList(iv?.edukasi), kolaborasi: cleanList(iv?.kolaborasi),
  };
}

type Dal = typeof defaultDal;

// ── JSONB → tipe DTO (defensif: kolom Json bisa apa saja) ──────────────────────
function s(v: unknown): string { return typeof v === "string" ? v : ""; }
function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}
function toData(v: unknown): { subjektif: string; objektif: string } {
  const o = (v ?? {}) as Record<string, unknown>;
  return { subjektif: s(o.subjektif), objektif: s(o.objektif) };
}
function toIntervensi(v: unknown) {
  const o = (v ?? {}) as Record<string, unknown>;
  return {
    observasi: strArr(o.observasi), terapeutik: strArr(o.terapeutik),
    edukasi: strArr(o.edukasi), kolaborasi: strArr(o.kolaborasi),
  };
}

function asShift(v: string): ShiftDTO { return v === "Siang" || v === "Malam" ? v : "Pagi"; }
function mapEvaluasi(rows: EvaluasiRow[]): EvaluasiShiftDTO[] {
  return rows.map((r) => ({
    id: r.id,
    tanggal: rsTanggal(r.waktu),
    jam: rsJam(r.waktu),
    shift: asShift(r.shift),
    subjektif: r.subjektif ?? "",
    objektif: r.objektif,
    statusLuaran: (r.statusLuaran || "Dipantau") as StatusLuaranDTO,
    perawat: r.perawat,
  }));
}

function toDTO(e: AsuhanEntity): AsuhanKeperawatanDTO {
  return {
    id: e.id,
    kodeSdki: e.kodeSdki,
    diagnosa: e.diagnosa,
    penyebab: e.penyebab,
    faktorResiko: e.faktorResiko,
    dataMayor: toData(e.dataMayor),
    dataMinor: toData(e.dataMinor),
    tujuanDurasi: e.tujuanDurasi,
    tujuanUnit: e.tujuanUnit === "Jam" ? "Jam" : "Hari",
    selama: e.selama,
    kriteriaHasil: e.kriteriaHasil,
    statusLuaran: e.statusLuaran as StatusLuaranDTO,
    intervensi: toIntervensi(e.intervensi),
    evaluasi: mapEvaluasi(e.evaluasiShift),
    tanggalInput: e.tanggalInput.toISOString(),
    perawat: e.perawat,
    verified: e.verified,
    verifiedBy: e.verifiedBy ?? "",
    verifiedAt: e.verifiedAt ? e.verifiedAt.toISOString() : "",
    aktif: e.aktif,
  };
}

function setDefined<T extends object, K extends keyof T>(t: T, k: K, v: T[K] | undefined) {
  if (v !== undefined) t[k] = v;
}

export function makeAsuhanKeperawatanService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function assertKunjungan(kunjunganId: string) {
    const k = await kunjunganDal.findById(kunjunganId);
    if (!k) throw Errors.notFound("Kunjungan tidak ditemukan");
    return k;
  }

  async function assertMilik(kunjunganId: string, itemId: string): Promise<AsuhanEntity> {
    const item = await dal.findById(itemId);
    if (!item || item.kunjunganId !== kunjunganId || item.deletedAt) {
      throw Errors.notFound("Asuhan keperawatan tidak ditemukan");
    }
    return item;
  }

  async function list(kunjunganId: string, _actor: Actor): Promise<AsuhanKeperawatanDTO[]> {
    await assertKunjungan(kunjunganId);
    const rows = await dal.list(kunjunganId);
    return rows.map(toDTO);
  }

  async function add(
    kunjunganId: string,
    input: AsuhanKeperawatanInput,
    actor: Actor,
  ): Promise<AsuhanKeperawatanDTO> {
    await assertKunjungan(kunjunganId);
    const perawat = await resolveActorNama(actor);
    const row = await dal.create({
      kunjunganId,
      kodeSdki: input.kodeSdki ?? "",
      diagnosa: input.diagnosa,
      penyebab: input.penyebab ?? "",
      faktorResiko: input.faktorResiko ?? "",
      dataMayor: cleanData(input.dataMayor),
      dataMinor: cleanData(input.dataMinor),
      tujuanDurasi: input.tujuanDurasi ?? "",
      tujuanUnit: input.tujuanUnit ?? "Hari",
      selama: input.selama ?? "",
      kriteriaHasil: cleanList(input.kriteriaHasil),
      statusLuaran: input.statusLuaran ?? "Dipantau",
      intervensi: cleanIntervensi(input.intervensi),
      tanggalInput: input.tanggalInput ? new Date(input.tanggalInput) : new Date(),
      perawat,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
    return toDTO(row);
  }

  async function update(
    kunjunganId: string,
    itemId: string,
    input: AsuhanKeperawatanUpdate,
    actor: Actor,
  ): Promise<AsuhanKeperawatanDTO> {
    await assertKunjungan(kunjunganId);
    const existing = await assertMilik(kunjunganId, itemId);

    const patch: UpdateAsuhanData = {};
    setDefined(patch, "kodeSdki", input.kodeSdki);
    setDefined(patch, "diagnosa", input.diagnosa);
    setDefined(patch, "penyebab", input.penyebab);
    setDefined(patch, "faktorResiko", input.faktorResiko);
    if (input.dataMayor !== undefined) patch.dataMayor = cleanData(input.dataMayor);
    if (input.dataMinor !== undefined) patch.dataMinor = cleanData(input.dataMinor);
    setDefined(patch, "tujuanDurasi", input.tujuanDurasi);
    setDefined(patch, "tujuanUnit", input.tujuanUnit);
    setDefined(patch, "selama", input.selama);
    if (input.kriteriaHasil !== undefined) patch.kriteriaHasil = cleanList(input.kriteriaHasil);
    setDefined(patch, "statusLuaran", input.statusLuaran);
    if (input.intervensi !== undefined) patch.intervensi = cleanIntervensi(input.intervensi);
    if (input.tanggalInput !== undefined) patch.tanggalInput = new Date(input.tanggalInput);
    setDefined(patch, "aktif", input.aktif);

    if (input.verified !== undefined && input.verified !== existing.verified) {
      patch.verified = input.verified;
      patch.verifiedBy = input.verified ? await resolveActorNama(actor) : null;
      patch.verifiedAt = input.verified ? new Date() : null;
    }

    if (Object.keys(patch).length > 0) {
      const count = await dal.update(itemId, patch);
      if (count === 0) throw Errors.notFound("Asuhan keperawatan tidak ditemukan");
    }
    return toDTO(await assertMilik(kunjunganId, itemId));
  }

  async function remove(kunjunganId: string, itemId: string, _actor: Actor): Promise<void> {
    await assertKunjungan(kunjunganId);
    await assertMilik(kunjunganId, itemId);
    await dal.softDelete(itemId);
  }

  // ── Evaluasi shift (tabel anak) ───────────────────────────────────────────
  // GET — timeline evaluasi 1 asuhan.
  async function listEvaluasi(
    kunjunganId: string, itemId: string, _actor: Actor,
  ): Promise<EvaluasiShiftDTO[]> {
    await assertKunjungan(kunjunganId);
    const item = await assertMilik(kunjunganId, itemId);
    return mapEvaluasi(item.evaluasiShift);
  }

  // POST — tambah 1 evaluasi shift; status luaran terbaru menetapkan status berjalan parent.
  // Kembalikan DTO asuhan ter-refresh (FE replace kartu: evaluasi[] + statusLuaran sinkron).
  async function addEvaluasi(
    kunjunganId: string, itemId: string, input: EvaluasiInput, actor: Actor, permintaanId?: string,
  ): Promise<AsuhanKeperawatanDTO> {
    const kunjungan = await assertKunjungan(kunjunganId);
    await assertMilik(kunjunganId, itemId);
    const waktu = input.waktu ? parseClientDateTime(input.waktu) : new Date();
    if (!waktu) throw Errors.validation("Waktu evaluasi tidak valid");
    const galat = galatWaktu(waktu, new Date(), kunjungan.dilayaniAt ?? kunjungan.waktuKunjungan);
    if (galat) throw Errors.validation(galat);
    const [perawat, aturan] = await Promise.all([resolveActorNama(actor), muatAturanShift()]);
    await simpanKiriman(
      () => transaction(async (tx) => {
        const baru = await dal.createEvaluasi({
          id: permintaanId,
          asuhanId: itemId,
          shift: dinasSaat(aturan, waktu).shift,
          subjektif: input.subjektif?.trim() ?? "",
          objektif: input.objektif.trim(),
          statusLuaran: input.statusLuaran,
          waktu,
          perawat,
          authorUserId: actor.userId,
          authorPegawaiId: actor.pegawaiId,
        }, tx);
        await dal.update(itemId, { statusLuaran: input.statusLuaran }, tx);
        return baru;
      }),
      () => kirimanMilik(permintaanId, actor, (id) => dal.findEvaluasi(id, itemId)),
    );
    return toDTO(await assertMilik(kunjunganId, itemId));
  }

  return { list, add, update, remove, listEvaluasi, addEvaluasi };
}

export const asuhanKeperawatanService = makeAsuhanKeperawatanService();
