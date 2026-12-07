import "server-only";

/** Baris DB schema `eklaim` → DTO klaim (C-A02/C-A04). Murni, tanpa DB. */

import type { GroupingRun, Koding, StatusBpjsRiwayat, EklaimAuditLog } from "@/generated/prisma/client";
import type { KlaimRow } from "@/lib/dal/eklaim/klaimDal";
import {
  KLAIM_TAHAP,
  STATUS_BPJS,
  type AuditKlaimDTO,
  type GalatEklaimDTO,
  type GroupingRunDTO,
  type HasilGroupingRingkasDTO,
  type KirimDTO,
  type KlaimListItemDTO,
  type KlaimTahap,
  type KodingItemDTO,
  type ModeKonektor,
  type OpsiGroupingDTO,
  type StatusBpjs,
  type StatusBpjsRiwayatDTO,
} from "@/lib/schemas/eklaim/klaim";
import { brutoDari, dpjpDari, jenisRawatDari, masukDari, pasienDari, pulangDari, type Episode, type KonteksEpisode } from "./episodeService";
import { tenggatDari } from "./kesiapan";

export const tahapDari = (v: string): KlaimTahap => ((KLAIM_TAHAP as readonly string[]).includes(v) ? (v as KlaimTahap) : "Draft");
export const indeksTahap = (t: KlaimTahap) => KLAIM_TAHAP.indexOf(t);
export const statusBpjsDari = (v: string | null): StatusBpjs | null =>
  v && (STATUS_BPJS as readonly string[]).includes(v) ? (v as StatusBpjs) : null;

function galatDari(v: unknown): GalatEklaimDTO | null {
  if (!v || typeof v !== "object") return null;
  const g = v as Partial<GalatEklaimDTO>;
  return g.kode && g.pesan && g.kelas && g.method && g.at ? (g as GalatEklaimDTO) : null;
}

function opsiDari(v: unknown): OpsiGroupingDTO[] {
  return Array.isArray(v)
    ? v
        .filter((o): o is OpsiGroupingDTO => !!o && typeof o === "object" && typeof (o as OpsiGroupingDTO).kode === "string")
        .map((o) => ({ kode: o.kode, deskripsi: String(o.deskripsi ?? ""), tarif: Number(o.tarif ?? 0) }))
    : [];
}

export function groupingDto(r: GroupingRun): GroupingRunDTO {
  return {
    id: r.id,
    sistem: r.sistem === "inacbg" ? "inacbg" : "idrg",
    stage: r.stage === 2 ? 2 : 1,
    kode: r.kodeHasil,
    deskripsi: r.deskripsi,
    mdc: r.mdc,
    costWeight: r.costWeight == null ? null : Number(r.costWeight),
    tarif: r.tarif,
    valid: r.valid,
    opsi: opsiDari(r.opsi),
    pilihan: r.pilihan,
    logicVersion: r.logicVersion ?? "-",
    oleh: r.olehNama ?? "—",
    at: r.at.toISOString(),
  };
}

/**
 * Hasil grouping yang BERLAKU. Riwayat run append-only (C-S04), jadi run terakhir bisa sudah gugur:
 * tahap mundur ke Draft (koding iDRG/isian berubah) atau InacbgKoding (koding INA-CBG berubah/re-edit)
 * berarti E-Klaim tidak lagi menyimpan hasil itu → null, bukan hasil basi yang bisa difinalkan.
 */
export function ringkasGrouping(runs: GroupingRun[], sistem: "idrg" | "inacbg", tahap: KlaimTahap): HasilGroupingRingkasDTO | null {
  if (indeksTahap(tahap) < indeksTahap(sistem === "idrg" ? "IdrgGrouped" : "InacbgGrouped")) return null;
  const terakhir = runs.filter((r) => r.sistem === sistem).at(-1);
  if (!terakhir) return null;
  const final = indeksTahap(tahap) >= indeksTahap(sistem === "idrg" ? "IdrgFinal" : "InacbgFinal");
  return { sistem, kode: terakhir.kodeHasil, deskripsi: terakhir.deskripsi, tarif: terakhir.tarif, final, valid: terakhir.valid };
}

export function kodingDto(k: Koding): KodingItemDTO {
  return {
    id: k.id,
    sistem: k.sistem === "inacbg" ? "inacbg" : "idrg",
    jenis: k.jenis === "px" ? "px" : "dx",
    urutan: k.urutan,
    kode: k.kode,
    deskripsi: k.deskripsi,
    jumlah: k.jumlah,
    grupSetting: k.grupSetting,
    imTidakBerlaku: k.imTidakBerlaku,
    sumberKlinis: k.sumberKlinis,
    oleh: k.authorNama ?? "—",
    at: k.updatedAt.toISOString(),
  };
}

export function riwayatDto(r: StatusBpjsRiwayat): StatusBpjsRiwayatDTO | null {
  const status = statusBpjsDari(r.status);
  if (!status) return null;
  return { status, keterangan: r.keterangan, sumber: r.sumber === "ws" ? "ws" : "manual", tanggal: r.tanggal.toISOString(), oleh: r.olehNama };
}

export function auditDto(a: EklaimAuditLog): AuditKlaimDTO {
  return {
    id: a.id,
    at: a.at.toISOString(),
    method: a.method,
    hasil: a.sukses ? "ok" : "galat",
    errorNo: a.errorNo,
    durasiMs: a.durasiMs,
    oleh: a.actorNama ?? "Sistem",
    // "uji" = nama lama mode dev (baris audit sebelum 2026-12-04).
    mode: (a.mode === "prod" ? "prod" : a.mode === "dev" || a.mode === "uji" ? "dev" : "mock") as ModeKonektor,
  };
}

export function kirimDto(k: KlaimRow): KirimDTO {
  const s = k.kirimStatus;
  return {
    status: s === "antre" || s === "ditahan" || s === "terkirim" || s === "gagal" ? s : "belum",
    kemkesAt: k.terkirimKemkesAt?.toISOString() ?? null,
    bpjsAt: k.terkirimBpjsAt?.toISOString() ?? null,
    keterangan: k.kirimKeterangan,
  };
}

/** Header klaim + episode → baris worklist. */
export function listItemDto(k: KlaimRow, ep: Episode, ctx: KonteksEpisode, runs: GroupingRun[]): KlaimListItemDTO {
  const tahap = tahapDari(k.tahap);
  const masuk = masukDari(ep);
  const pulang = pulangDari(ep, ctx);
  return {
    id: k.id,
    noSep: k.noSep,
    kunjunganId: k.kunjunganUtamaId,
    pasien: pasienDari(ep),
    jenisRawat: k.jenisRawat === "RI" ? "RI" : jenisRawatDari(ep),
    masukAt: masuk.toISOString(),
    pulangAt: pulang?.toISOString() ?? null,
    dpjp: dpjpDari(ep, ctx),
    tahap,
    statusBpjs: statusBpjsDari(k.statusBpjs),
    basi: { ya: k.basi, alasan: k.basiAlasan },
    idrg: ringkasGrouping(runs, "idrg", tahap),
    inacbg: ringkasGrouping(runs, "inacbg", tahap),
    tarifRsBruto: brutoDari(ep, ctx),
    galat: galatDari(k.galat),
    // Periode klaim = acuan yang terakhir dikirim ke E-Klaim (sama dengan saringan bulan & send_claim);
    // klaim lama tanpa acuan → dihitung dari sumber.
    tenggat: k.periodeAt ? tenggatDari(k.periodeAt, k.periodeAt) : tenggatDari(pulang, masuk),
    koder: k.koderNama,
    kirim: kirimDto(k),
    updatedAt: k.updatedAt.toISOString(),
    version: k.version,
  };
}
