// Aturan persetujuan tindakan kedokteran (informed consent) — MURNI, dipakai server & form.
//
// Dasar:
//  • UU 17/2023 Pasal 293 — penjelasan paling sedikit: (a) diagnosis, (b) indikasi, (c) tindakan &
//    tujuannya, (d) risiko & komplikasi, (e) alternatif & risikonya, (f) risiko bila tindakan tidak
//    dilakukan, (g) prognosis. Tindakan invasif/berisiko tinggi → persetujuan tertulis, ditandatangani
//    pasien/yang mewakili dan DISAKSIKAN satu tenaga medis/tenaga kesehatan (ayat 8).
//  • UU 17/2023 Pasal 294 — penjelasan biaya oleh fasilitas pelayanan kesehatan.
//  • PMK 290/2008 Pasal 7 (aturan teknis yang masih dipakai selama Permenkes turunan Ps. 293 ayat 12
//    belum terbit) — + tata cara tindakan; penjelasan dicatat dengan tanda penerima informasi.
//  • Format lazim RS (manual KKI): tabel "Jenis informasi · Isi informasi · Tanda" + pernyataan
//    pemberi & penerima informasi, lalu pernyataan Persetujuan/Penolakan bertanda tangan + 2 saksi.

export const HUBUNGAN_SENDIRI = "Pasien Sendiri";
export const ISI_MAKS = 2000;

export const KODE_BUTIR = [
  "diagnosis", "dasar_diagnosis", "tindakan", "indikasi", "tata_cara", "tujuan",
  "risiko", "komplikasi", "prognosis", "alternatif", "risiko_tanpa_tindakan", "biaya", "lain",
] as const;
export type KodeButir = (typeof KODE_BUTIR)[number];

export interface ButirInformasi {
  kode: KodeButir;
  label: string;
  wajib: boolean;
  /** Rujukan aturan singkat (ditampilkan sebagai keterangan). */
  dasar?: string;
  petunjuk: string;
  /** Frasa siap pakai (ditambahkan ke isi, bukan menimpa). */
  saran?: readonly string[];
}

export const BUTIR_INFORMASI: readonly ButirInformasi[] = [
  { kode: "diagnosis", label: "Diagnosis (kerja & banding)", wajib: true, dasar: "UU 17/2023 Ps. 293 (3) a",
    petunjuk: "Diagnosis kerja dan diagnosis banding." },
  { kode: "dasar_diagnosis", label: "Dasar diagnosis", wajib: false,
    petunjuk: "Temuan anamnesis, pemeriksaan fisik, dan penunjang yang mendasari diagnosis.",
    saran: ["Anamnesis", "Pemeriksaan fisik", "Laboratorium", "Radiologi", "EKG"] },
  { kode: "tindakan", label: "Tindakan kedokteran", wajib: true, dasar: "Ps. 293 (3) c",
    petunjuk: "Nama tindakan yang diusulkan dan cakupannya." },
  { kode: "indikasi", label: "Indikasi tindakan", wajib: true, dasar: "Ps. 293 (3) b",
    petunjuk: "Alasan medis tindakan perlu dilakukan pada pasien ini." },
  { kode: "tata_cara", label: "Tata cara", wajib: true, dasar: "PMK 290/2008 Ps. 7",
    petunjuk: "Langkah tindakan, jenis pembiusan, perkiraan lama, dan perawatan sesudahnya.",
    saran: ["Bius lokal", "Bius umum", "Sedasi", "Tanpa pembiusan"] },
  { kode: "tujuan", label: "Tujuan", wajib: true, dasar: "Ps. 293 (3) c",
    petunjuk: "Hasil yang diharapkan: diagnostik, terapeutik, paliatif, atau pencegahan.",
    saran: ["Diagnostik", "Terapeutik", "Paliatif", "Pencegahan"] },
  { kode: "risiko", label: "Risiko", wajib: true, dasar: "Ps. 293 (3) d",
    petunjuk: "Risiko yang melekat pada tindakan.",
    saran: ["Nyeri", "Perdarahan", "Infeksi", "Reaksi alergi obat/bahan", "Reaksi pembiusan"] },
  { kode: "komplikasi", label: "Komplikasi", wajib: true, dasar: "Ps. 293 (3) d",
    petunjuk: "Komplikasi yang mungkin terjadi, termasuk yang jarang tetapi berat.",
    saran: ["Cedera organ sekitar", "Tromboemboli", "Perlu tindakan ulang", "Kematian (jarang)"] },
  { kode: "prognosis", label: "Prognosis", wajib: true, dasar: "Ps. 293 (3) g",
    petunjuk: "Perkiraan hasil sesudah tindakan (ad vitam, ad functionam, ad sanationam).",
    saran: ["Ad vitam: bonam", "Ad vitam: dubia ad bonam", "Ad vitam: dubia ad malam", "Ad functionam: dubia ad bonam", "Ad sanationam: dubia ad bonam"] },
  { kode: "alternatif", label: "Alternatif & risikonya", wajib: true, dasar: "Ps. 293 (3) e",
    petunjuk: "Pilihan lain yang tersedia beserta risikonya." },
  { kode: "risiko_tanpa_tindakan", label: "Risiko bila tindakan tidak dilakukan", wajib: true, dasar: "Ps. 293 (3) f",
    petunjuk: "Akibat yang mungkin terjadi bila pasien tidak menjalani tindakan." },
  { kode: "biaya", label: "Perkiraan biaya", wajib: false, dasar: "Ps. 294",
    petunjuk: "Perkiraan biaya atau penjamin, dijelaskan oleh fasilitas.",
    saran: ["Dijamin BPJS Kesehatan sesuai ketentuan", "Biaya pribadi — rincian dari kasir", "Dijamin asuransi"] },
  { kode: "lain", label: "Lain-lain", wajib: false,
    petunjuk: "Mis. kemungkinan perluasan tindakan, rencana transfusi, atau dokumentasi foto.",
    saran: ["Kemungkinan perluasan tindakan bila ditemukan kondisi lain", "Kemungkinan transfusi darah"] },
];

export const BUTIR_BY_KODE = Object.fromEntries(BUTIR_INFORMASI.map((b) => [b.kode, b])) as Record<KodeButir, ButirInformasi>;

/** Bentuk minimal yang diperiksa (dipenuhi input API & isian form). */
export interface IsianDiperiksa {
  tindakanNama: string;
  dokterPelaksana: string;
  pemberiInformasi: string | null;
  informasi: { kode: KodeButir; isi: string; dipahami: boolean }[];
  penandaHubungan: string;
  penandaNama: string;
  pakaiPenerjemah: boolean;
  penerjemahNama?: string;
  penerjemahBahasa?: string;
  keputusan: "setuju" | "menolak" | "";
  saksiPetugas: string;
  /** Jam dinding RS "YYYY-MM-DDTHH:mm". */
  waktu: string;
}

export type FieldIc =
  | "tindakan" | "dokter" | "pemberi" | `informasi.${KodeButir}` | "penanda.hubungan" | "penanda.nama"
  | "penerjemah" | "keputusan" | "saksiPetugas" | "waktu";

/**
 * Galat per field. `sekarangRs` = jam dinding RS kini "YYYY-MM-DDTHH:mm" (server: dari rsParts;
 * klien: jam lokal) — waktu persetujuan tak boleh lebih dari 10 menit ke depan.
 */
export function periksaIc(i: IsianDiperiksa, sekarangRs?: string): Partial<Record<FieldIc, string>> {
  const g: Partial<Record<FieldIc, string>> = {};
  if (i.tindakanNama.trim().length < 3) g.tindakan = "Tindakan wajib diisi.";
  if (!i.dokterPelaksana.trim()) g.dokter = "Dokter pelaksana wajib dipilih.";
  if (i.pemberiInformasi !== null && !i.pemberiInformasi.trim()) g.pemberi = "Pilih dokter yang memberi informasi.";

  const peta = new Map(i.informasi.map((b) => [b.kode, b]));
  for (const b of BUTIR_INFORMASI) {
    const isi = peta.get(b.kode);
    const teks = isi?.isi.trim() ?? "";
    if (b.wajib && teks.length < 2) g[`informasi.${b.kode}`] = `${b.label} wajib dijelaskan.`;
    else if (teks.length > ISI_MAKS) g[`informasi.${b.kode}`] = `${b.label} terlalu panjang (maks. ${ISI_MAKS} karakter).`;
    else if (teks && !isi?.dipahami) g[`informasi.${b.kode}`] = `${b.label} belum ditandai dipahami penerima informasi.`;
  }

  if (!i.penandaHubungan.trim()) g["penanda.hubungan"] = "Hubungan dengan pasien wajib dipilih.";
  if (i.penandaHubungan !== HUBUNGAN_SENDIRI && i.penandaNama.trim().length < 2) {
    g["penanda.nama"] = "Nama pemberi persetujuan wajib diisi.";
  }
  if (i.pakaiPenerjemah && (!(i.penerjemahNama ?? "").trim() || !(i.penerjemahBahasa ?? "").trim())) {
    g.penerjemah = "Nama penerjemah dan bahasa wajib diisi.";
  }
  if (!i.keputusan) g.keputusan = "Pilih setuju atau menolak.";
  if (i.saksiPetugas.trim().length < 2) g.saksiPetugas = "Saksi tenaga medis/kesehatan wajib diisi (UU 17/2023 Ps. 293 ayat 8).";

  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(i.waktu)) g.waktu = "Tanggal dan jam persetujuan wajib diisi.";
  else if (sekarangRs && menit(i.waktu) - menit(sekarangRs) > 10) g.waktu = "Waktu persetujuan tidak boleh di masa depan.";
  return g;
}

/** Menit sejak epoch untuk "YYYY-MM-DDTHH:mm" (diperlakukan UTC — hanya untuk selisih). */
function menit(ymdhm: string): number {
  const [d, t] = ymdhm.split("T");
  const [y, m, dd] = d.split("-").map(Number);
  const [hh, mi] = t.split(":").map(Number);
  return Date.UTC(y, m - 1, dd, hh, mi) / 60000;
}
