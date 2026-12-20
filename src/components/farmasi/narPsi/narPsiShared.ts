// Register Narkotika & Psikotropika — helper tampilan (murni, tanpa React).
// UU 35/2009 · UU 5/1997 · PMK 3/2015 · SIPNAP (Dinkes/BPOM).
//
// BUKAN sumber stok. Data dari GET /farmasi/register-np (katalog master.Obat golongan N/P +
// ledger & saldo Inventory + identitas resep yang didispensasi). Penerimaan, transfer, dan stok
// opname dilakukan di modul Inventory; pengeluaran ke pasien mengalir dari dispensing Resep.

import type { MutasiJenis, NarPsiKategori, RegisterNpObatDTO } from "@/lib/schemas/farmasi/registerNarPsi";

export type { NarPsiKategori };

// ── Jenis mutasi ledger → label + lencana (warna lembut, tanpa ungu) ─────────────
export const MUTASI_CFG: Record<MutasiJenis, { label: string; badge: string }> = {
  IN:       { label: "Masuk",       badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  OUT:      { label: "Keluar",      badge: "bg-rose-50 text-rose-700 ring-rose-200" },
  TRANSFER: { label: "Transfer",    badge: "bg-sky-50 text-sky-700 ring-sky-200" },
  ADJUST:   { label: "Penyesuaian", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  OPNAME:   { label: "Opname",      badge: "bg-slate-100 text-slate-700 ring-slate-200" },
};

/** Golongan legal → singkatan + titik identitas (Narkotika rose · Psikotropika pink). */
export function golonganTampil(golongan: string): { singkat: string; label: string; dot: string } {
  const [jenis, gol] = golongan.split("_");
  const n = jenis === "Narkotika";
  return {
    singkat: `${n ? "N" : "P"}-${gol ?? "?"}`,
    label: `${jenis} Gol. ${gol ?? "?"}`,
    dot: n ? "bg-rose-500" : "bg-pink-500",
  };
}

export type StatusStokNp = "habis" | "rendah" | "aman" | "tanpa";

/** Status saldo kini: tanpa = belum tercatat di Inventory · rendah = ≤ ROP (bila ROP diatur). */
export function statusStok(o: RegisterNpObatDTO): StatusStokNp {
  if (!o.punyaStok) return "tanpa";
  if (o.saldoKini <= 0) return "habis";
  if (o.rop > 0 && o.saldoKini <= o.rop) return "rendah";
  return "aman";
}

export const STATUS_STOK_CFG: Record<StatusStokNp, { label: string; badge: string }> = {
  habis:  { label: "Habis",         badge: "bg-rose-50 text-rose-700 ring-rose-200" },
  rendah: { label: "Stok rendah",   badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  aman:   { label: "Aman",          badge: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  tanpa:  { label: "Belum di stok", badge: "bg-slate-100 text-slate-600 ring-slate-200" },
};

/** Angka dengan pemisah ribuan id-ID. */
export const angka = (n: number) => n.toLocaleString("id-ID");
/** Angka bertanda untuk kolom mutasi (+12 / −3 / 0). */
export const bertanda = (n: number) => (n > 0 ? `+${angka(n)}` : n < 0 ? `−${angka(-n)}` : "0");

// ── Bulan (kalender lokal perangkat; laporan dihitung server menurut zona RS) ─────

export function kunciBulan(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function geserBulan(bulan: string, n: number): string {
  const [y, m] = bulan.split("-").map(Number);
  return kunciBulan(new Date(y, m - 1 + n, 1));
}

export function labelBulan(bulan: string): string {
  const [y, m] = bulan.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

/** 12 bulan terakhir (terbaru dulu) untuk pilihan periode. */
export function daftarBulan(kini: string, jumlah = 12): string[] {
  return Array.from({ length: jumlah }, (_, i) => geserBulan(kini, -i));
}

/** Batas lapor SIPNAP: tanggal 10 bulan berikutnya. Mengembalikan sisa hari kalender dari `hariIni`. */
export function batasSipnap(bulan: string, hariIni: Date): { tanggal: Date; sisaHari: number } {
  const [y, m] = bulan.split("-").map(Number);
  const tanggal = new Date(y, m, 10);
  const awalHari = new Date(hariIni.getFullYear(), hariIni.getMonth(), hariIni.getDate());
  return { tanggal, sisaHari: Math.round((tanggal.getTime() - awalHari.getTime()) / 86_400_000) };
}

export function fmtTanggal(d: Date | string): string {
  return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtWaktu(iso: string): { tgl: string; jam: string } {
  const d = new Date(iso);
  return {
    tgl: d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }),
    jam: d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
  };
}
