// Model & aturan murni landing Rawat Jalan: adapter worklist API → RJItem, konfigurasi status
// antrean-poli, ringkasan angka, dan format waktu tunggu. Tanpa React (mudah diuji).
//
//   Order_Masuk ─(Panggil)→ Dipanggil ─(Terima)→ Dilayani ─(Selesaikan di rekam)→ Selesai
//        └──────────(Batal kunjungan)──────────→ Dikembalikan_Admisi

import type { KunjunganDTO, KunjunganListItemDTO } from "@/lib/api/kunjungan";
import type { RJPoli, TipePenjamin } from "@/lib/data";
import { bisaDiterima, hariTerlewat } from "@/lib/kunjungan/penerimaan";
import { statusRJ, type RJOrderStatus } from "@/lib/rawat-jalan/statusAntreanRJ";
import { localYmd } from "@/lib/time/localTime";
import { ageFrom, fmtJam, toRJPoli } from "../rjLiveApi";

export interface RJItem {
  id: string;
  nomorAntrean: string | null;
  noKunjungan: string;
  noRM: string;
  nama: string;
  gender: "L" | "P";
  umur: number;
  poli: RJPoli;
  dpjpId: string | null;
  /** Nama DPJP dari katalog dokter (null = belum ditetapkan / belum dimuat). */
  dokter: string | null;
  keluhan: string;
  penjamin: TipePenjamin;
  noSep: string | null;
  waktuIso: string;
  /** Hari kunjungan "YYYY-MM-DD" menurut zona lokal. */
  tanggal: string;
  jam: string;
  selesaiIso: string | null;
  status: string;
  order: RJOrderStatus;
  terlewat: boolean;
  bisaDiterima: boolean;
  recall: number;
  version: number;
}

export function toItem(
  dto: KunjunganListItemDTO,
  dokterNama: Readonly<Record<string, string>>,
  hariIni: string,
): RJItem {
  const { unit, status, callState } = dto;
  const hari = localYmd(dto.waktuKunjungan);
  return {
    id: dto.id,
    nomorAntrean: dto.nomorAntrean,
    noKunjungan: dto.noKunjungan,
    noRM: dto.pasien.noRm,
    nama: dto.pasien.nama,
    gender: dto.pasien.gender,
    umur: ageFrom(dto.pasien.tanggalLahir),
    poli: toRJPoli(dto.poli),
    dpjpId: dto.dpjpId,
    dokter: dto.dpjpId ? dokterNama[dto.dpjpId] ?? null : null,
    keluhan: dto.keluhan?.trim() ?? "",
    penjamin: dto.penjaminTipe as TipePenjamin,
    noSep: dto.sep?.noSep ?? null,
    waktuIso: dto.waktuKunjungan,
    tanggal: hari,
    jam: fmtJam(dto.waktuKunjungan),
    selesaiIso: dto.selesaiAt,
    status,
    order: statusRJ(dto),
    terlewat: hariTerlewat({ unit, hari }, hariIni),
    bisaDiterima: bisaDiterima({ unit, status, callState, hari }, hariIni),
    recall: dto.recallCount,
    version: dto.version,
  };
}

export const tambalKunjungan = (
  daftar: readonly KunjunganListItemDTO[],
  { id, status, callState, recallCount, version }: KunjunganDTO,
): KunjunganListItemDTO[] =>
  daftar.map((k) => (k.id === id ? { ...k, status, callState, recallCount, version } : k));

// ── Status antrean-poli ───────────────────────────────────

export interface StatusDef {
  label: string;
  /** Lencana lembut (latar + teks ≥ AA). */
  badge: string;
  dot: string;
  /** Segmen bilah komposisi. */
  bar: string;
}

export const RJ_STATUS: Record<RJOrderStatus, StatusDef> = {
  Belum_Hadir:         { label: "Belum hadir",     badge: "bg-white text-slate-600 ring-1 ring-slate-200 ring-inset", dot: "bg-slate-300", bar: "bg-slate-200" },
  Order_Masuk:         { label: "Belum dipanggil", badge: "bg-slate-100 text-slate-700",     dot: "bg-slate-400",   bar: "bg-slate-300" },
  Dipanggil:           { label: "Dipanggil",       badge: "bg-amber-100 text-amber-800",     dot: "bg-amber-500",   bar: "bg-amber-400" },
  Dilayani:            { label: "Dilayani",        badge: "bg-sky-100 text-sky-800",         dot: "bg-sky-500",     bar: "bg-sky-500" },
  Selesai:             { label: "Selesai",         badge: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500", bar: "bg-emerald-500" },
  Dikembalikan_Admisi: { label: "Dikembalikan",    badge: "bg-rose-100 text-rose-800",       dot: "bg-rose-500",    bar: "bg-rose-400" },
};

/** Status yang tampil di tab "Order masuk" (antrean pra-pelayanan). */
export const PRA_LAYANAN: readonly RJOrderStatus[] = ["Order_Masuk", "Dipanggil"];
export const isPraLayanan = (o: RJOrderStatus): boolean => PRA_LAYANAN.includes(o);
export const diOrderMasuk = (o: RJOrderStatus): boolean => o === "Belum_Hadir" || isPraLayanan(o);
/** Rekam medis boleh dibuka hanya sesudah pasien diterima (dilayani) atau selesai. */
export const bisaBukaRekam = (o: RJOrderStatus): boolean => o === "Dilayani" || o === "Selesai";

// ── Ringkasan ─────────────────────────────────────────────

export interface Ringkasan {
  /** Kunjungan dalam cakupan (hari ini saat tampilan langsung, atau periode terpilih). */
  kunjungan: number;
  belumHadir: number;
  belumDipanggil: number;
  dipanggil: number;
  dilayani: number;
  selesai: number;
  dikembalikan: number;
}

export function hitungRingkasan(items: readonly RJItem[], periodeAktif: boolean, hariIni: string): Ringkasan {
  const r: Ringkasan = { kunjungan: 0, belumHadir: 0, belumDipanggil: 0, dipanggil: 0, dilayani: 0, selesai: 0, dikembalikan: 0 };
  for (const it of items) {
    // Tampilan langsung memuat semua antrean aktif + selesai terkini (bisa hari lalu) →
    // "kunjungan" & "selesai" dibatasi hari ini agar angkanya bermakna.
    const hari = periodeAktif || it.tanggal === hariIni;
    if (hari) r.kunjungan++;
    switch (it.order) {
      case "Belum_Hadir": r.belumHadir++; break;
      case "Order_Masuk": r.belumDipanggil++; break;
      case "Dipanggil": r.dipanggil++; break;
      case "Dilayani": r.dilayani++; break;
      case "Selesai":
        if (periodeAktif || (it.selesaiIso ? localYmd(it.selesaiIso) === hariIni : hari)) r.selesai++;
        break;
      case "Dikembalikan_Admisi": if (hari) r.dikembalikan++; break;
    }
  }
  return r;
}

// ── Waktu ─────────────────────────────────────────────────

export function menitSejak(iso: string, now: number): number {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : Math.max(0, Math.floor((now - t) / 60_000));
}

/** 5 → "5 mnt" · 75 → "1 j 15 mnt" · 1500 → "1 hr 1 j". */
export function fmtDurasi(menit: number): string {
  if (menit < 1) return "< 1 mnt";
  if (menit < 60) return `${menit} mnt`;
  const j = Math.floor(menit / 60);
  if (j < 24) return menit % 60 ? `${j} j ${menit % 60} mnt` : `${j} j`;
  const h = Math.floor(j / 24);
  return j % 24 ? `${h} hr ${j % 24} j` : `${h} hr`;
}

/** Ambang waktu tunggu pra-pelayanan yang disorot (menit). */
export const TUNGGU_LAMA = 60;

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/** "2026-07-12" → "12 Jul 2026" (pecah string; hindari geser zona). */
export function fmtYmd(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${Number(m[3])} ${BULAN[Number(m[2]) - 1] ?? m[2]} ${m[1]}` : ymd;
}

export function inisial(nama: string): string {
  const kata = nama.replace(/[^\p{L}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  return ((kata[0]?.[0] ?? "") + (kata.length > 1 ? kata[kata.length - 1][0] : "")).toUpperCase() || "?";
}
