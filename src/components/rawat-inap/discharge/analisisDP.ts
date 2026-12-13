// Analisis turunan tab Discharge Planning (murni): kepatuhan skrining 24 jam, kelengkapan asesmen,
// LACE, cakupan edukasi esensial, butir kesiapan pulang (otomatis + manual), skor kesiapan, dan
// daftar tindak lanjut. Tidak menyimpan apa pun — dihitung ulang dari state tiap render.

import {
  BUTIR_MANUAL, butirWajib, hasilSkrining, hitungLace, kunciHariLokal, selisihHari,
} from "@/lib/discharge/katalogDischarge";
import { statusDariTopik, type Asesmen, type Checklist, type TopikEdukasi } from "./dischargeShared";
import type { RmeOtomatis } from "./useRmeOtomatis";
import type { Nada } from "./dpUi";

export type SubDP = "ringkasan" | "asesmen" | "edukasi" | "kesiapan";
/** Tab rekam medis RI lain yang bisa dibuka dari sini. */
export type TabLuar = "pasien-pulang" | "rekonsiliasi" | "resep";
export type Tujuan = { sub: SubDP } | { tab: TabLuar };

export interface ButirKesiapan {
  id: string;
  label: string;
  ket: string;
  wajib: boolean;
  /** true = terpenuhi · false = belum · null = tidak dapat dicek. */
  ok: boolean | null;
  sumber: "otomatis" | "manual";
  catatan?: string;
  tujuan?: Tujuan;
}

export interface TindakLanjut { id: string; nada: Nada; teks: string; tujuan: Tujuan; label: string }

const JAM = 3_600_000;

export function analisisDP(input: {
  asesmen: Asesmen;
  topik: TopikEdukasi[];
  checklist: Checklist;
  rme: RmeOtomatis;
  masukAt: string | null;
  pertamaAt: string | null;
  hariKe: number;
  now: number;
}) {
  const { asesmen: a, topik, checklist, rme, masukAt, pertamaAt, hariKe, now } = input;

  // ── Skrining & tenggat 24 jam (PP 1 m · AKP 5 "sejak awal") ──
  const skrining = hasilSkrining(a.skrining);
  const batasMs = masukAt ? new Date(masukAt).getTime() + 24 * JAM : null;
  const pertamaMs = pertamaAt ? new Date(pertamaAt).getTime() : null;
  const tenggat: { status: "tepat" | "terlambat" | "berjalan" | "lewat" | "tak-diketahui"; sisaJam: number } =
    batasMs === null ? { status: "tak-diketahui", sisaJam: 0 }
      : pertamaMs !== null ? { status: pertamaMs <= batasMs ? "tepat" : "terlambat", sisaJam: 0 }
        : now <= batasMs ? { status: "berjalan", sisaJam: Math.max(0, Math.ceil((batasMs - now) / JAM)) }
          : { status: "lewat", sisaJam: 0 };

  // ── Kelengkapan asesmen ──
  const kurang: string[] = [];
  if (!skrining.selesai) kurang.push(`Skrining P3 (${skrining.terisi}/6)`);
  if (!a.tanggalRencanaKRS) kurang.push("Perkiraan tanggal pulang");
  if (!a.tujuanPulang) kurang.push("Tujuan pulang");
  if (skrining.perluLengkap && !a.caregiverNama.trim()) kurang.push("Pendamping di rumah");
  if (!a.kesiapanBelajar.kesediaan) kurang.push("Kesediaan menerima edukasi");
  const asesmenLengkap = kurang.length === 0;

  // ── Rencana tanggal pulang & LACE ──
  const hariIni = kunciHariLokal(new Date(now));
  const hariLagi = a.tanggalRencanaKRS ? selisihHari(hariIni, a.tanggalRencanaKRS) : null;
  const masukKunci = masukAt ? kunciHariLokal(new Date(masukAt)) : null;
  const lamaRawat = a.tanggalRencanaKRS && masukKunci
    ? Math.max(hariKe, selisihHari(masukKunci, a.tanggalRencanaKRS))
    : hariKe;
  const lace = hitungLace(a.lace, lamaRawat);

  // ── Edukasi ──
  const esensial = topik.filter((t) => t.esensial);
  const esensialPaham = esensial.filter((t) => statusDariTopik(t) === "paham").length;
  const tercakup = topik.filter((t) => t.sesi.length > 0).length;
  const perluUlang = topik.filter((t) => ["ulang", "tidak"].includes(statusDariTopik(t)));
  const belumEsensial = esensial.filter((t) => statusDariTopik(t) === "belum");
  const edukasiSiap = esensial.length > 0 && esensialPaham === esensial.length;

  // ── Butir kesiapan pulang ──
  const konteks = {
    alatBantu: a.kebutuhanAlatBantu,
    homecare: a.kebutuhanHomecare || a.tujuanPulang === "rumah_homecare",
    perluLengkap: skrining.perluLengkap,
    rujukBalik: a.layananLanjutan.some((l) => /FKTP|Prolanis/.test(l)),
  };
  const otomatis: ButirKesiapan[] = [
    { id: "auto-edukasi", label: "Edukasi esensial dipahami (teach-back)", ket: `${esensialPaham}/${esensial.length} topik esensial · KE 5`, wajib: true, ok: edukasiSiap, sumber: "otomatis", tujuan: { sub: "edukasi" } },
    { id: "auto-rekon", label: "Rekonsiliasi obat fase pulang", ket: `${rme.rekon.ket} · PKPO 4`, wajib: true, ok: rme.rekon.ok, sumber: "otomatis", tujuan: { tab: "rekonsiliasi" } },
    { id: "auto-obat", label: "Resep obat pulang dikirim ke farmasi", ket: rme.obatPulang.ket, wajib: false, ok: rme.obatPulang.ok, sumber: "otomatis", tujuan: { tab: "pasien-pulang" } },
    { id: "auto-kontrol", label: "Jadwal kontrol dibuat", ket: `${rme.kontrol.ket} · AKP 5 EP d`, wajib: true, ok: rme.kontrol.ok, sumber: "otomatis", tujuan: { tab: "pasien-pulang" } },
    { id: "auto-resume", label: "Ringkasan pasien pulang ditandatangani DPJP", ket: `${rme.resume.ket} · AKP 5.1`, wajib: true, ok: rme.resume.ok, sumber: "otomatis", tujuan: { tab: "pasien-pulang" } },
    { id: "auto-tagihan", label: "Administrasi tagihan / penjamin", ket: rme.tagihan.ket, wajib: false, ok: rme.tagihan.ok, sumber: "otomatis" },
  ];
  const manual: ButirKesiapan[] = BUTIR_MANUAL.map((b) => {
    const st = checklist.manual[b.id] ?? { confirmed: false, catatan: "" };
    return { id: b.id, label: b.label, ket: b.ket, wajib: butirWajib(b.syarat, konteks), ok: st.confirmed, sumber: "manual", catatan: st.catatan };
  });
  const butir = [...otomatis, ...manual];
  const wajib = butir.filter((b) => b.wajib);
  const wajibOk = wajib.filter((b) => b.ok === true).length;

  // ── Skor kesiapan (asesmen 30 · edukasi esensial 30 · butir wajib 40) ──
  const skor = Math.round(
    (asesmenLengkap ? 30 : skrining.selesai ? 15 : 0)
    + (esensial.length ? (30 * esensialPaham) / esensial.length : 0)
    + (wajib.length ? (40 * wajibOk) / wajib.length : 0),
  );

  // ── Tindak lanjut ──
  const tl: TindakLanjut[] = [];
  if (tenggat.status === "lewat") tl.push({ id: "tenggat", nada: "bahaya", teks: "Skrining P3 melewati 24 jam sejak masuk", tujuan: { sub: "asesmen" }, label: "Isi skrining" });
  else if (!skrining.selesai) tl.push({ id: "skrining", nada: "waspada", teks: `Skrining P3 belum lengkap (${skrining.terisi}/6)`, tujuan: { sub: "asesmen" }, label: "Isi skrining" });
  if (skrining.selesai && !asesmenLengkap) tl.push({ id: "asesmen", nada: "waspada", teks: `Asesmen belum lengkap: ${kurang.join(", ")}`, tujuan: { sub: "asesmen" }, label: "Lengkapi" });
  if (lace.lengkap && lace.risiko === "tinggi") tl.push({ id: "lace", nada: "bahaya", teks: `Risiko rawat ulang tinggi (LACE ${lace.total}) — libatkan MPP & rencanakan kontak 48–72 jam pasca pulang`, tujuan: { sub: "asesmen" }, label: "Lihat LACE" });
  if (hariLagi !== null && hariLagi < 0) tl.push({ id: "edd", nada: "waspada", teks: "Perkiraan tanggal pulang sudah lewat — perbarui rencana", tujuan: { sub: "asesmen" }, label: "Perbarui" });
  if (perluUlang.length) tl.push({ id: "ulang", nada: "waspada", teks: `${perluUlang.length} topik edukasi perlu diulang`, tujuan: { sub: "edukasi" }, label: "Buka edukasi" });
  if (belumEsensial.length) tl.push({ id: "esensial", nada: "info", teks: `${belumEsensial.length} topik edukasi esensial belum diberikan`, tujuan: { sub: "edukasi" }, label: "Buka edukasi" });
  const dekat = hariLagi !== null && hariLagi <= 1;
  for (const b of otomatis) {
    if (b.wajib && b.ok === false && b.tujuan && "tab" in b.tujuan && dekat) {
      tl.push({ id: b.id, nada: "waspada", teks: `${b.label}: ${b.ket.split(" · ")[0]}`, tujuan: b.tujuan, label: b.tujuan.tab === "rekonsiliasi" ? "Buka rekonsiliasi" : "Buka Pasien Pulang" });
    }
  }

  return {
    skrining, tenggat, kurang, asesmenLengkap, hariLagi, lamaRawat, lace,
    edukasi: { esensialTotal: esensial.length, esensialPaham, tercakup, total: topik.length, perluUlang, belumEsensial, siap: edukasiSiap },
    butir, wajibTotal: wajib.length, wajibOk, skor, tindakLanjut: tl,
  };
}

export type AnalisisDP = ReturnType<typeof analisisDP>;

export const NADA_RISIKO: Record<"rendah" | "sedang" | "tinggi", Nada> = { rendah: "aman", sedang: "waspada", tinggi: "bahaya" };
export const LABEL_RISIKO: Record<"rendah" | "sedang" | "tinggi", string> = { rendah: "Rendah", sedang: "Sedang", tinggi: "Tinggi" };
