// Aturan skrining kontras (murni, sama di layar & server): jawaban skrining + riwayat reaksi + fungsi ginjal
// → rekomendasi bertingkat + tindakan pencegahan. Rekomendasi membantu, keputusan tetap di dokter radiologi.
// Pokoknya: ganti zat didahulukan dari premedikasi (ACR–AAAAI & ESUR 2025); reaksi golongan lain, seafood, dan
// povidon iodin tidak mengubah tindakan; reaksi kulit berat → golongan itu tidak diberikan lagi.

import {
  lebihBerat, LABEL_GOLONGAN, ZAT, zatDari, zatPengganti,
  type Awitan, type Derajat, type Golongan, type JenisReaksi, type Pencegahan,
} from "./katalogKontras";

export const TRI = ["ya", "tidak", "tidakTahu"] as const;
export type Tri = (typeof TRI)[number];
export const GINJAL = ["tidak", "pgk", "aki", "dialisis", "tidakTahu"] as const;
export type Ginjal = (typeof GINJAL)[number];
export const HAMIL = ["tidak", "mungkin", "ya"] as const;
export type Hamil = (typeof HAMIL)[number];

export interface IsianSkrining {
  golongan: Golongan;
  riwayatReaksi: Tri;
  asma: Tri | null;
  penyekatBeta: Tri | null;
  ginjal: Ginjal | null;
  metformin: Tri | null;
  tiroid: Tri | null;
  hamil: Hamil | null;
  /** mg/dL; dari Lab EHIS atau hasil luar. */
  kreatinin: number | null;
  /** YYYY-MM-DD. */
  kreatininTanggal: string | null;
  kreatininSumber: "lab" | "luar" | null;
}
export type KunciTanya = Exclude<keyof IsianSkrining, "golongan" | "kreatinin" | "kreatininTanggal" | "kreatininSumber">;

export interface Tanya { k: KunciTanya; tanya: string; ket?: string; opsi: readonly { v: string; label: string }[] }
const YTT = [{ v: "tidak", label: "Tidak" }, { v: "ya", label: "Ya" }, { v: "tidakTahu", label: "Tidak tahu" }] as const;

/** Pertanyaan yang relevan untuk golongan & pasien ini (yang tidak relevan tidak ditanyakan). */
export function daftarTanya(golongan: Golongan, pasien: { gender: "L" | "P"; usia: number | null }): Tanya[] {
  const vaskular = golongan !== "Oral";
  const subur = pasien.gender === "P" && (pasien.usia === null || (pasien.usia >= 10 && pasien.usia <= 55));
  return [
    { k: "riwayatReaksi", tanya: "Pernah bereaksi terhadap kontras?", ket: "Kontras saat CT, MRI, kateterisasi, atau foto lain.", opsi: YTT },
    ...(vaskular ? [
      { k: "asma", tanya: "Asma yang sedang kambuh atau tidak terkontrol?", opsi: YTT },
      { k: "penyekatBeta", tanya: "Minum obat penyekat beta?", ket: "Mis. bisoprolol, propranolol.", opsi: YTT },
      { k: "ginjal", tanya: "Gangguan ginjal?", opsi: [{ v: "tidak", label: "Tidak" }, { v: "pgk", label: "Penyakit ginjal kronik" }, { v: "aki", label: "Gagal ginjal akut" }, { v: "dialisis", label: "Cuci darah" }, { v: "tidakTahu", label: "Tidak tahu" }] },
    ] satisfies Tanya[] : []),
    ...(golongan === "Iodium" ? [
      { k: "metformin", tanya: "Minum metformin?", opsi: YTT },
      { k: "tiroid", tanya: "Hipertiroid yang belum terkontrol?", opsi: YTT },
    ] satisfies Tanya[] : []),
    ...(subur ? [{ k: "hamil", tanya: "Hamil?", opsi: [{ v: "tidak", label: "Tidak" }, { v: "mungkin", label: "Mungkin" }, { v: "ya", label: "Ya" }] } satisfies Tanya] : []),
  ];
}

/** eGFR CKD-EPI 2021 (mL/menit/1,73 m²), dewasa saja. */
export function hitungEgfr(kreatinin: number | null, usia: number | null, gender: "L" | "P"): number | null {
  if (!kreatinin || kreatinin <= 0 || usia === null || usia < 18) return null;
  const p = gender === "P";
  const r = kreatinin / (p ? 0.7 : 0.9);
  return Math.round(142 * Math.min(r, 1) ** (p ? -0.241 : -0.302) * Math.max(r, 1) ** -1.2 * 0.9938 ** usia * (p ? 1.012 : 1));
}

/** Usia tahun penuh; tanggal lahir disimpan UTC tengah malam. */
export function usiaTahun(tanggalLahir: string | null, kini: Date): number | null {
  if (!tanggalLahir) return null;
  const l = new Date(tanggalLahir);
  if (Number.isNaN(l.getTime())) return null;
  const belum = kini.getMonth() < l.getUTCMonth() || (kini.getMonth() === l.getUTCMonth() && kini.getDate() < l.getUTCDate());
  return kini.getFullYear() - l.getUTCFullYear() - (belum ? 1 : 0);
}

// ── Catatan alergi umum ─────────────────────────────────────────────────────

/** Nama alergen di rekam medis → menyangkut kontras? `golongan` null = tidak jelas golongannya. */
export function bacaAlergen(teks: string): { kontras: boolean; golongan: Golongan | null; zat: string | null } {
  const t = teks.toLowerCase();
  if (/povidon|betadine/.test(t)) return { kontras: false, golongan: null, zat: null };
  for (const { kode, ...z } of ZAT) {
    if (t.includes(kode) || z.merek.toLowerCase().split(", ").some((m) => t.includes(m))) return { kontras: true, golongan: z.golongan, zat: kode };
  }
  if (/gadolin/.test(t)) return { kontras: true, golongan: "Gadolinium", zat: null };
  if (/yodium|iodium|iodin|iodine/.test(t)) return { kontras: true, golongan: "Iodium", zat: null };
  return { kontras: /kontras|contrast/.test(t), golongan: null, zat: null };
}

// ── Penilaian ───────────────────────────────────────────────────────────────

export interface ReaksiRingkas {
  golongan: Golongan;
  zat: string | null;
  jenis: JenisReaksi;
  derajat: Derajat;
  awitan: Awitan;
  bahayaKulit: boolean;
}

/** larang = jangan diberikan · dokter = perlu keputusan dokter radiologi · siap = boleh dengan pencegahan · info. */
export type Tingkat = "larang" | "dokter" | "siap" | "info";
export interface Rekomendasi { k: string; tingkat: Tingkat; judul: string; isi: string; pencegahan: Pencegahan[] }

const BERAT_TINGKAT: Record<Tingkat, number> = { info: 0, siap: 1, dokter: 2, larang: 3 };
export const tingkatTertinggi = (rs: readonly Rekomendasi[]): Tingkat =>
  rs.reduce<Tingkat>((t, r) => (BERAT_TINGKAT[r.tingkat] > BERAT_TINGKAT[t] ? r.tingkat : t), "info");

const daftarZat = (golongan: Golongan, pemicu: readonly (string | null)[]) => zatPengganti(golongan, pemicu).map((z) => z.nama).join(", ");

export function nilaiSkrining(
  s: IsianSkrining,
  konteks: { reaksi: readonly ReaksiRingkas[]; labelBelumRinci: readonly string[]; egfr: number | null },
): Rekomendasi[] {
  const out: Rekomendasi[] = [];
  const tambah = (k: string, tingkat: Tingkat, judul: string, isi: string, pencegahan: Pencegahan[] = []) => out.push({ k, tingkat, judul, isi, pencegahan });
  const { egfr } = konteks;
  const vaskular = s.golongan !== "Oral";

  // Riwayat reaksi golongan yang sama.
  const segolongan = konteks.reaksi.filter((r) => r.golongan === s.golongan);
  const alergi = segolongan.filter((r) => r.jenis === "Hipersensitivitas");
  if (alergi.length) {
    const pemicu = [...new Set(alergi.map((r) => r.zat))];
    const terberat = alergi.reduce((a, b) => (lebihBerat(b.derajat, a.derajat) ? b : a));
    const ganti = daftarZat(s.golongan, pemicu);
    const saranZat = ganti
      ? `Ganti dengan zat lain: ${ganti}.${pemicu.includes(null) ? " Zat pemicu tidak diketahui, jadi pilihan ini lebih lemah." : ""}`
      : "Belum ada zat pengganti yang disarankan acuan. Konsultasikan ke alergolog.";
    if (alergi.some((r) => r.bahayaKulit)) {
      tambah("kulit-berat", "larang", "Pernah reaksi kulit berat", `Jangan berikan ${LABEL_GOLONGAN[s.golongan].toLowerCase()} apa pun. Pakai pemeriksaan pengganti dan rujuk ke alergolog.`);
    } else if (terberat.derajat === "Berat") {
      tambah("alergi-berat", "dokter", "Pernah reaksi alergi berat", `Utamakan pemeriksaan tanpa kontras atau tunda sampai ada hasil alergolog. Bila tetap diperlukan: ${saranZat} Premedikasi disarankan ACR–AAAAI, tetapi tidak rutin menurut ESUR.`, ["gantiZat", "timResusitasi", "observasi30"]);
    } else if (terberat.derajat !== "Ringan") {
      tambah("alergi-sedang", "dokter", terberat.derajat === "Sedang" ? "Pernah reaksi alergi sedang" : "Pernah reaksi alergi, derajat tidak diketahui", `${saranZat} Premedikasi bisa dipertimbangkan bersama dokter radiologi, bukan keharusan.`, ["gantiZat", "observasi30"]);
    } else {
      tambah("alergi-ringan", "siap", "Pernah reaksi alergi ringan", `${saranZat} Premedikasi tidak diperlukan.`, ["gantiZat", "observasi30"]);
    }
    if (!alergi.some((r) => r.bahayaKulit) && alergi.some((r) => r.awitan === "lambat")) {
      tambah("alergi-lambat", "siap", "Reaksinya muncul lambat", "Premedikasi tidak dianjurkan untuk reaksi lambat. Jelaskan ke pasien bahwa ruam bisa muncul lagi sampai seminggu kemudian.", ["instruksiTertulis"]);
    }
  }
  if (segolongan.some((r) => r.jenis === "Fisiologis")) {
    tambah("fisiologis", "info", "Pernah reaksi fisiologis", "Mual, rasa hangat, atau vasovagal bukan alergi. Tidak perlu ganti zat atau premedikasi.");
  }
  if (konteks.reaksi.some((r) => r.golongan !== s.golongan && r.jenis === "Hipersensitivitas")) {
    tambah("golongan-lain", "info", "Reaksi terhadap golongan lain", `Tidak menambah tindakan untuk ${LABEL_GOLONGAN[s.golongan].toLowerCase()}.`);
  }
  if (!alergi.length) {
    if (s.riwayatReaksi === "ya" && !segolongan.length) {
      tambah("belum-rinci", "dokter", "Reaksi sebelumnya belum dirinci", "Catat zat, gejala, dan derajatnya di Riwayat reaksi. Rekomendasi menyesuaikan setelah itu.");
    } else if (konteks.labelBelumRinci.length) {
      const nama = konteks.labelBelumRinci.map((x) => `"${x}"`).join(", ");
      if (s.riwayatReaksi === "tidak") tambah("label", "siap", `Rekam medis mencatat alergi ${nama}`, "Pasien menyatakan tidak pernah bereaksi terhadap kontras. Minta dokter penanggung jawab membetulkan daftar alergi.");
      else tambah("label", "dokter", `Rekam medis mencatat alergi ${nama}`, "Catatan ini tidak menyebut kejadiannya. Tanyakan zat, gejala, dan waktunya, lalu catat di Riwayat reaksi.");
    } else if (s.riwayatReaksi === "tidakTahu") {
      tambah("riwayat-tak-tahu", "siap", "Riwayat reaksi tidak diketahui", "Tanyakan keluarga atau cek hasil pemeriksaan lama. Awasi pasien setelah pemberian.", vaskular ? ["observasi30"] : []);
    }
  }

  // Faktor pasien.
  if (s.asma === "ya") tambah("asma", "dokter", "Asma belum terkontrol", "Stabilkan asma dulu bila pemeriksaan bisa ditunda. Risiko bronkospasme lebih tinggi.", ["observasi30"]);
  if (s.penyekatBeta === "ya" && alergi.length) tambah("penyekat-beta", "info", "Memakai penyekat beta", "Respons terhadap adrenalin bisa berkurang. Siapkan glukagon.");

  const ginjalBerat = s.ginjal === "aki" || (egfr !== null && egfr < 30);
  if (s.golongan === "Iodium") {
    if (s.ginjal === "dialisis") tambah("dialisis", "info", "Menjalani cuci darah", "Hidrasi tidak diperlukan. Jadwal cuci darah tidak perlu diubah.");
    else if (ginjalBerat) {
      tambah("ginjal", "dokter", s.ginjal === "aki" ? "Gagal ginjal akut" : `eGFR ${egfr}, di bawah 30`, "Timbang manfaat terhadap risiko gangguan ginjal. Bila diberikan, pakai dosis serendah mungkin.", ["hidrasi", ...(s.metformin === "ya" ? ["jedaMetformin" as const] : [])]);
    } else if (egfr !== null && egfr < 45) {
      tambah("ginjal-ringan", "info", `eGFR ${egfr}, antara 30 dan 44`, "Kontras IV umumnya aman. Pertimbangkan hidrasi bila ada faktor risiko lain. Metformin boleh dilanjutkan.");
    }
    if (s.tiroid === "ya") tambah("tiroid", "dokter", "Hipertiroid belum terkontrol", "Kontras iodium dapat memicu krisis tiroid. Diskusikan dengan dokter yang merawat.");
  }
  if (s.golongan === "Gadolinium" && (ginjalBerat || s.ginjal === "dialisis")) {
    tambah("nsf", "siap", "Fungsi ginjal rendah", "Jangan pakai gadodiamid atau gadopentetat (risiko NSF). Zat makrosiklik berisiko sangat rendah.");
  }
  if (vaskular && egfr === null && s.ginjal !== "dialisis" && (s.ginjal === "pgk" || s.ginjal === "tidakTahu" || s.metformin === "ya")) {
    tambah("kreatinin", s.ginjal === "pgk" ? "dokter" : "siap", "Fungsi ginjal belum diketahui", "Periksa kreatinin sebelum kontras bila pemeriksaan tidak darurat.");
  }
  if (s.hamil === "ya") tambah("hamil", "dokter", "Pasien hamil", s.golongan === "Gadolinium" ? "Gadolinium hanya bila hasilnya mengubah penanganan dan tidak ada pilihan lain." : "Berikan hanya bila benar-benar diperlukan. Pertimbangkan USG atau MRI tanpa kontras.");
  if (s.hamil === "mungkin") tambah("hamil", "dokter", "Mungkin hamil", "Pastikan dengan tes kehamilan sebelum pemeriksaan.");
  return out.sort((a, b) => BERAT_TINGKAT[b.tingkat] - BERAT_TINGKAT[a.tingkat]);
}

export const saranPencegahan = (rs: readonly Rekomendasi[]): Pencegahan[] => [...new Set(rs.flatMap((r) => r.pencegahan))];

// ── Keputusan ───────────────────────────────────────────────────────────────

export const KEPUTUSAN = ["lanjut", "tunda", "tanpaKontras"] as const;
export type Keputusan = (typeof KEPUTUSAN)[number];
export const LABEL_KEPUTUSAN: Record<Keputusan, string> = { lanjut: "Lanjut dengan kontras", tunda: "Tunda", tanpaKontras: "Tanpa kontras" };

/** Yang wajib menyertai keputusan "lanjut" pada tingkat ini. */
export function syaratKeputusan(tingkat: Tingkat, keputusan: Keputusan): { dokter: boolean; alasan: boolean } {
  if (keputusan !== "lanjut") return { dokter: false, alasan: keputusan === "tunda" };
  return { dokter: tingkat === "dokter" || tingkat === "larang", alasan: tingkat === "larang" };
}

/** Peringatan memilih zat: pemicu lama, kelompok yang bereaksi silang, atau gadolinium grup I pada ginjal rendah. */
export function peringatanZat(
  kode: string, reaksi: readonly ReaksiRingkas[], ginjalRendah: boolean,
): { wajibAlasan: boolean; pesan: string } | null {
  const z = zatDari(kode);
  if (!z) return null;
  const pemicu = [...new Set(reaksi.filter((r) => r.golongan === z.golongan && r.jenis === "Hipersensitivitas").map((r) => r.zat))];
  if (pemicu.includes(kode)) return { wajibAlasan: true, pesan: `${z.nama} pernah memicu reaksi alergi pada pasien ini.` };
  if (z.nsf && ginjalRendah) return { wajibAlasan: true, pesan: `${z.nama} berisiko NSF pada fungsi ginjal rendah.` };
  if (pemicu.length && !zatPengganti(z.golongan, pemicu).some((x) => x.kode === kode)) {
    return { wajibAlasan: false, pesan: `${z.nama} bukan zat pengganti yang disarankan untuk riwayat reaksi pasien ini.` };
  }
  return null;
}
