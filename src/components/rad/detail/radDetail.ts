// Model halaman detail order Radiologi (murni, tanpa React): aturan verifikasi identitas & penerbitan
// laporan, draf ekspertise ⇄ payload API, kerangka laporan, dan isian akuisisi per modalitas.
// Sumber data = DTO server langsung (`GET /rad/orders/:id` + hasil + akuisisi); tahap, prioritas, dan
// waktu layanan memakai model landing yang sama (`toRadItem`) supaya angka di kedua halaman identik.

import type { RadAcuanDTO, RadDrlDTO, RadOrderDetailDTO, RadOrderWorklistDTO } from "@/lib/schemas/rad/radOrder";
import type { RadResultDTO, SaveRadResultBody } from "@/lib/schemas/rad/radResult";
import type { RadAkuisisiDTO, SaveRadAkuisisiBody } from "@/lib/schemas/rad/radAkuisisi";
import type { KontrasDTO } from "@/lib/schemas/rad/kontras";
import type { RadItem } from "../landing/radLanding";

/** Semua data satu order di halaman detail. */
export interface DetailRad {
  order: RadOrderDetailDTO;
  /** Bentuk ringkas landing (tahap, prioritas, target waktu). */
  item: RadItem;
  hasil: RadResultDTO | null;
  /** Akun tidak berwenang membaca ekspertise (radiografer) — ringkasan tetap dari order. */
  hasilTertutup: boolean;
  akuisisi: RadAkuisisiDTO | null;
  /** Skrining, pemberian & reaksi kontras; "galat" = gagal dimuat (tidak pernah dianggap tanpa riwayat). */
  kontras: KontrasDTO | "galat";
}

/** Order radiologi lain milik pasien (tanpa yang dibatalkan). null = sedang dimuat. */
export type RiwayatRad = readonly RadOrderWorklistDTO[] | null | "galat";

const STATUS_BATAL = ["Ditolak", "Dibatalkan"];
/** Laporan sudah ditandatangani — tidak bisa diubah. */
export const sudahTerbit = (status: string): boolean => status === "Selesai" || status === "Divalidasi";
export const dibatalkan = (status: string): boolean => STATUS_BATAL.includes(status);
/** Ekspertise & akuisisi bisa ditulis: order sudah diterima dan belum terbit. */
export const bisaDitulis = (status: string): boolean => status === "Diterima" || status === "Diperiksa";

/** Status order pada kepala & navigasi. */
export type StatusTampil = "menunggu" | "akuisisi" | "selesai" | "ditolak";
export const STATUS_RAD: Record<StatusTampil, { label: string; badge: string; dot: string }> = {
  menunggu: { label: "Menunggu", badge: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  akuisisi: { label: "Akuisisi", badge: "bg-orange-100 text-orange-700", dot: "bg-orange-500" },
  selesai: { label: "Selesai", badge: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  ditolak: { label: "Ditolak", badge: "bg-rose-100 text-rose-700", dot: "bg-rose-500" },
};
export function statusTampil(status: string): StatusTampil {
  if (sudahTerbit(status)) return "selesai";
  if (dibatalkan(status)) return "ditolak";
  return status === "Menunggu" ? "menunggu" : "akuisisi";
}

// ── Tab ─────────────────────────────────────────────────────────────────────

export type TabRad = "laporan" | "akuisisi" | "citra" | "kontras" | "riwayat";

// ── Temuan kritis ───────────────────────────────────────────────────────────

/** Temuan yang wajib segera dilaporkan ke dokter pengirim. */
export const TEMUAN_KRITIS = [
  "Pneumothorax Masif", "Tension Pneumothorax", "Perdarahan Intrakranial Akut", "Diseksi Aorta",
  "PE Masif", "Fraktur Servikal Instabil", "Hemoperitoneum Masif", "Infark Miokard Akut",
] as const;

export type CaraLapor = "Telepon" | "Langsung" | "WhatsApp" | "SMS";
export interface LaporKritis { cara: CaraLapor; penerima: string; pelapor: string; jam: string }

// ── Draf ekspertise ─────────────────────────────────────────────────────────

export interface DrafEkspertise {
  indikasi: string;
  teknik: string;
  temuan: string;
  kesan: string;
  saran: string;
  /** pegawaiId radiolog penanda tangan ("" = belum dipilih). */
  radiologId: string;
  kritis: string[];
  /** Temuan kritis di luar daftar (teks bebas, "" = tidak ada). */
  kritisLain: string;
}

export function drafAwal(order: RadOrderDetailDTO, hasil: RadResultDTO | null): DrafEkspertise {
  const kategori = (hasil?.criticalFindings ?? []).map((f) => f.kategori).filter(Boolean);
  const baku = new Set<string>(TEMUAN_KRITIS);
  return {
    indikasi: hasil ? hasil.indikasiKlinis : (order.catatan ?? ""),
    teknik: hasil?.teknik ?? "",
    temuan: hasil?.temuan ?? "",
    kesan: hasil?.kesan ?? "",
    saran: hasil?.saran ?? "",
    radiologId: "",
    kritis: kategori.filter((k) => baku.has(k)),
    kritisLain: kategori.filter((k) => !baku.has(k)).join(", "),
  };
}

export const daftarKritis = (d: DrafEkspertise): string[] => {
  const lain = d.kritisLain.trim();
  return lain ? [...d.kritis, lain] : [...d.kritis];
};

/** Isi draf sama? Radiolog tidak dihitung bila hanya terisi otomatis (bukan perubahan pengguna). */
export function drafSama(a: DrafEkspertise, b: DrafEkspertise): boolean {
  const kunci = (d: DrafEkspertise) =>
    JSON.stringify([d.indikasi, d.teknik, d.temuan, d.kesan, d.saran, d.radiologId, [...d.kritis].sort(), d.kritisLain]);
  return kunci(a) === kunci(b);
}

export function payloadEkspertise(
  d: DrafEkspertise,
  opsi: { radiolog: string; terbit: false } | { radiolog: string; terbit: true; lapor: LaporKritis | null },
): SaveRadResultBody {
  const lapor = opsi.terbit ? opsi.lapor : null;
  return {
    indikasiKlinis: d.indikasi,
    teknik: d.teknik,
    temuan: d.temuan,
    kesan: d.kesan,
    saran: d.saran || undefined,
    radiolog: opsi.radiolog,
    radiologPegawaiId: d.radiologId || undefined,
    criticalFindings: daftarKritis(d).map((kategori) => ({
      kategori,
      ...(lapor
        ? { metode: lapor.cara, namaDokter: lapor.penerima, pelapor: lapor.pelapor, jamLapor: lapor.jam, confirmed: true }
        : { confirmed: false }),
    })),
    finalize: opsi.terbit,
  };
}

// ── Syarat terbit ───────────────────────────────────────────────────────────

export type KunciSyarat = "identitas" | "temuan" | "kesan" | "radiolog";
export interface Syarat { k: KunciSyarat; label: string; galat: string; ok: boolean }

/** Syarat menerbitkan laporan, berurutan sesuai letaknya di halaman (fokus pindah ke yang pertama kurang). */
export function syaratTerbit(
  d: DrafEkspertise,
  opsi: { terverifikasi: boolean; adaPenandaTangan: boolean },
): Syarat[] {
  return [
    { k: "identitas", label: "Identitas pasien terverifikasi", galat: "Verifikasi identitas pasien dulu.", ok: opsi.terverifikasi },
    { k: "temuan", label: "Temuan", galat: "Isi temuan pemeriksaan.", ok: d.temuan.trim() !== "" },
    { k: "kesan", label: "Kesan", galat: "Isi kesan pemeriksaan.", ok: d.kesan.trim() !== "" },
    { k: "radiolog", label: "Dokter penanda tangan", galat: "Pilih dokter penanda tangan.", ok: opsi.adaPenandaTangan },
  ];
}

// ── Kerangka laporan ────────────────────────────────────────────────────────

/** Sisipkan kerangka katalog ke Temuan: kosong → jadi isi; sudah ada isi → ditambahkan di bawahnya. */
export function sisipKerangka(temuan: string, acuan: Pick<RadAcuanDTO, "nama" | "temuan">, berjudul: boolean): string {
  const blok = berjudul ? `${acuan.nama}\n${acuan.temuan}` : acuan.temuan;
  const isi = temuan.trimEnd();
  return isi ? `${isi}\n\n${blok}` : blok;
}

/** Kerangka masih utuh di Temuan → tidak perlu ditawarkan lagi. */
export const kerangkaAda = (temuan: string, acuan: Pick<RadAcuanDTO, "temuan">): boolean =>
  acuan.temuan !== "" && temuan.includes(acuan.temuan);

// ── Akuisisi ────────────────────────────────────────────────────────────────

export type KunciAkuisisi =
  | "kvp" | "mas" | "fov" | "slice" | "probe" | "frekuensi" | "sekuens" | "kv" | "mAs"
  | "ctdiVol" | "dlp" | "dap" | "waktuFluoro" | "doseEntrance";

export interface IsianAkuisisi { k: KunciAkuisisi; label: string; satuan?: string; contoh?: string; angka: boolean }

const PARAM: Record<string, IsianAkuisisi[]> = {
  CT: [
    { k: "kvp", label: "Tegangan tabung", satuan: "kVp", contoh: "120", angka: true },
    { k: "mas", label: "mAs efektif", satuan: "mAs", contoh: "250", angka: true },
    { k: "fov", label: "FOV", contoh: "36 cm", angka: false },
    { k: "slice", label: "Tebal irisan", contoh: "1,25 mm", angka: false },
  ],
  US: [
    { k: "probe", label: "Jenis probe", contoh: "Linear", angka: false },
    { k: "frekuensi", label: "Frekuensi", contoh: "7,5 MHz", angka: false },
  ],
  MR: [{ k: "sekuens", label: "Sekuens (pisahkan dengan koma)", contoh: "T1 axial, T2 FLAIR, DWI", angka: false }],
};
const PARAM_SINAR: IsianAkuisisi[] = [
  { k: "kv", label: "Tegangan tabung", satuan: "kV", contoh: "70", angka: true },
  { k: "mAs", label: "Arus-waktu", satuan: "mAs", contoh: "16", angka: true },
];
const DOSIS: Record<string, IsianAkuisisi[]> = {
  CT: [
    { k: "ctdiVol", label: "CTDIvol", satuan: "mGy", angka: true },
    { k: "dlp", label: "DLP", satuan: "mGy·cm", angka: true },
  ],
  RF: [
    { k: "dap", label: "DAP", satuan: "mGy·cm²", angka: true },
    { k: "waktuFluoro", label: "Waktu fluoroskopi", satuan: "detik", angka: true },
  ],
};
const DOSIS_PERMUKAAN: IsianAkuisisi[] = [{ k: "doseEntrance", label: "Dosis masuk permukaan", satuan: "mGy", angka: true }];

/** USG & MRI tidak memakai radiasi pengion → tanpa log dosis dan proteksi radiasi. */
export const pengion = (modalitas: readonly string[]): boolean => modalitas.some((m) => m !== "US" && m !== "MR");

const unik = (xs: IsianAkuisisi[]) => xs.filter((x, i) => xs.findIndex((y) => y.k === x.k) === i);

export function isianAkuisisi(modalitas: readonly string[]): { param: IsianAkuisisi[]; dosis: IsianAkuisisi[] } {
  const sinar = (m: string) => m === "XR" || m === "MG" || m === "RF";
  return {
    param: unik(modalitas.flatMap((m) => PARAM[m] ?? (sinar(m) ? PARAM_SINAR : []))),
    dosis: unik(modalitas.flatMap((m) => DOSIS[m] ?? (m === "XR" || m === "MG" ? DOSIS_PERMUKAAN : []))),
  };
}

/** Teks angka gaya Indonesia ("1,25") → angka. Kosong → undefined; bukan angka/negatif → null. */
export function bacaAngka(teks: string): number | undefined | null {
  const t = teks.trim().replace(",", ".");
  if (!t) return undefined;
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

export type NilaiAkuisisi = Partial<Record<KunciAkuisisi, string>>;

const teksAngka = (n: number) => String(n).replace(".", ",");

export function nilaiAkuisisi(a: RadAkuisisiDTO | null): NilaiAkuisisi {
  if (!a) return {};
  const out: NilaiAkuisisi = {};
  const semua = { ...a.paramTeknis, ...a.dosis } as Record<string, unknown>;
  const kunci: KunciAkuisisi[] = ["kvp", "mas", "fov", "slice", "probe", "frekuensi", "sekuens", "kv", "mAs", "ctdiVol", "dlp", "dap", "waktuFluoro", "doseEntrance"];
  for (const k of kunci) {
    const v = semua[k];
    if (typeof v === "number") out[k] = teksAngka(v);
    else if (typeof v === "string" && v) out[k] = v;
    else if (Array.isArray(v) && v.length) out[k] = v.join(", ");
  }
  return out;
}

/** DRL terketat (nilai terkecil) di antara pemeriksaan order — dari Katalog Radiologi. */
export function drlOrder(acuan: readonly RadAcuanDTO[], k: keyof RadDrlDTO): number | null {
  const n = acuan.map((a) => a.drl?.[k] ?? null).filter((x): x is number => x !== null);
  return n.length ? Math.min(...n) : null;
}

/** Isian akuisisi → blok payload. Isian angka yang tidak terbaca dilaporkan di `salah`. */
export function payloadAkuisisi(
  modalitas: readonly string[], nilai: NilaiAkuisisi, acuan: readonly RadAcuanDTO[],
): { salah: KunciAkuisisi[]; paramTeknis?: SaveRadAkuisisiBody["paramTeknis"]; dosis?: SaveRadAkuisisiBody["dosis"] } {
  const { param, dosis } = isianAkuisisi(modalitas);
  const salah: KunciAkuisisi[] = [];
  const kumpul = (xs: IsianAkuisisi[]) => {
    const o: Record<string, unknown> = {};
    for (const x of xs) {
      const t = (nilai[x.k] ?? "").trim();
      if (!t) continue;
      if (x.k === "sekuens") o[x.k] = t.split(",").map((s) => s.trim()).filter(Boolean);
      else if (!x.angka) o[x.k] = t;
      else {
        const n = bacaAngka(t);
        if (n === null) salah.push(x.k);
        else o[x.k] = n;
      }
    }
    return o;
  };
  const p = kumpul(param);
  const d = kumpul(dosis);
  if (Object.keys(d).length) {
    // Acuan saat dicatat ikut disimpan agar perbandingan tidak berubah bila katalog diubah.
    const acu = { drlCtdiVol: ["ctdiVol", "ctdiVol"], drlDlp: ["dlp", "dlp"], drlEntrance: ["doseEntrance", "doseEntrance"] } as const;
    for (const [kunci, [isi, drl]] of Object.entries(acu)) {
      const v = d[isi] !== undefined ? drlOrder(acuan, drl) : null;
      if (v !== null) d[kunci] = v;
    }
  }
  return {
    salah,
    paramTeknis: Object.keys(p).length ? (p as SaveRadAkuisisiBody["paramTeknis"]) : undefined,
    dosis: Object.keys(d).length ? (d as SaveRadAkuisisiBody["dosis"]) : undefined,
  };
}

// ── Format ──────────────────────────────────────────────────────────────────

/** Tanggal lahir disimpan UTC tengah malam → bagian tanggal dibaca UTC. */
export const fmtTglLahir = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "—";

export const fmtWaktu = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const LABEL_PENANDA = { nama: "Nama", tglLahir: "Tanggal lahir", noRm: "No. RM" } as const;

export const labelKontras = (jenis: string): string =>
  ({ IV_Iodinasi: "Iodium intravena", Oral: "Kontras oral", Rektal: "Kontras rektal", Gadolinium: "Gadolinium", Kombinasi: "Kontras kombinasi" })[jenis] ?? jenis.replaceAll("_", " ");
