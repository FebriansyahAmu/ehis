/**
 * Uji kontrak konektor E-Klaim terhadap instance E-Klaim DEV (EG-29 · PRD Q-E1).
 *
 * Menjalankan alur langkah 1 ruang kerja klaim lewat konektor yang SAMA dengan aplikasi
 * (`panggilEklaim` + kontrak Zod + `gabungKoneksi`), memakai data pasien SINTETIS:
 *
 *   A baca    search_diagnosis · search_diagnosis/procedures_inagrouper · search_procedures
 *   B cek     delete_claim SEP fiktif → NIK koder dikenal SEBELUM ada yang ditulis
 *   C tulis   new_claim → set_claim_data → idrg_diagnosa_set → idrg_procedure_set
 *   D baca    idrg_diagnosa_get · idrg_procedure_get · get_claim_data (dicocokkan dgn yang dikirim)
 *   G group   grouper iDRG stage 1 (→ stage 2 bila ada top-up) → idrg_grouper_final → get_claim_data (status
 *             final) — langkah 2 ruang kerja; G5–G7 reedit iDRG dijalankan SESUDAH fase H
 *   H inacbg  idrg_to_inacbg_import → get_claim_data (koding INA-CBG terisi) → inacbg_diagnosa_set /
 *             inacbg_procedure_set (kirim ulang hasil import; nomor_sep di data + metadata) → grouper INA-CBG
 *             stage 1 (→ stage 2 bila ada special CMG) → inacbg_grouper_final → status final →
 *             inacbg_grouper_reedit → status normal — langkah 3 ruang kerja
 *   I final   claim_final → get_claim_data (klaim_status_cd final) → claim_print (isi = PDF, C-A17) → reedit_claim →
 *             status kembali — langkah 4
 *             (dijalankan selagi INA-CBG final; TIDAK PERNAH send_claim*: klaim uji tidak dikirim ke pusat data)
 *   J sitb    sitb_validate → (bila valid) get_claim_data: catat kunci SITB → sitb_invalidate — C-A20, sesudah fase D.
 *             Tanpa --sitb: nomor fiktif, galat bisnis diharapkan — yang diuji nama field `nomor_register_sitb`
 *             [verifikasi] & amplop galat. Dengan --sitb <nomor>: nomor register SITB uji yang benar-benar ada.
 *   E bersih  delete_claim → delete_patient (selalu, juga saat langkah C/D gagal)
 *
 * Tiap respons sukses dicek: lolos kontrak Zod + daftar kunci yang belum dikenal kontrak (skema
 * `.passthrough()` menerimanya diam-diam — inilah bahan memperketat kontrak bertanda [verifikasi]).
 *
 * Pengaman: mode prod DITOLAK (mock = latihan tanpa jaringan) · kunci, NIK koder & nomor kartu tidak
 * pernah dicetak · berkas respons (--simpan) disamarkan · konfigurasi = env (loader Next.js) + baris
 * `eklaim.konfigurasi`, persis seperti aplikasi.
 *
 *   npm run eklaim:uji-kontrak -- --baca-saja
 *   npm run eklaim:uji-kontrak -- --koder <username> [--simpan <folder>] [--pertahankan]
 *   npm run eklaim:uji-kontrak -- --koder <username> --hapus <nomor_sep> [--rm <nomor_rm>]
 *   npm run eklaim:uji-kontrak -- --koder <username> --ulang <nomor_rm_uji>   (pakai ulang data uji tertinggal)
 *   tambah --tanpa-grouping untuk melewati fase G & H · --tanpa-inacbg untuk melewati fase H saja ·
 *   --tanpa-sitb untuk melewati fase J · --sitb <nomor> nomor register SITB uji (tidak dicetak di berkas --simpan)
 * NIK koder bisa juga dari env EKLAIM_UJI_KODER_NIK (tidak dicetak).
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";
import { pasangResolverTs } from "./lib/resolve-ts.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const { values: arg } = parseArgs({
  options: {
    "baca-saja": { type: "boolean", default: false },
    koder: { type: "string" },
    simpan: { type: "string" },
    hapus: { type: "string" },
    rm: { type: "string" },
    ulang: { type: "string" },
    pertahankan: { type: "boolean", default: false },
    "tanpa-grouping": { type: "boolean", default: false },
    "tanpa-inacbg": { type: "boolean", default: false },
    "tanpa-sitb": { type: "boolean", default: false },
    sitb: { type: "string" },
    bantuan: { type: "boolean", short: "h", default: false },
  },
});

createRequire(path.join(ROOT, "package.json"))("@next/env").loadEnvConfig(ROOT, true, { info: () => {}, error: console.error });
pasangResolverTs(ROOT);

const { getEklaimEnv, gabungKoneksi } = await import("@/lib/eklaim/server/config");
const { panggilEklaim } = await import("@/lib/eklaim/server/client");
const { KONTRAK, TarifRsWs } = await import("@/lib/eklaim/server/kontrak");
const { METHOD } = await import("@/lib/eklaim/server/methods");
const { ambilBlok, dekripsi, kunciDariHex } = await import("@/lib/eklaim/server/crypto");
const { decryptPii } = await import("@/lib/crypto/pii");
const { waktuWs } = await import("@/lib/services/eklaim/kesiapan");
const pg = (await import("pg")).default;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- respons mentah E-Klaim: bentuknya justru yang diuji
type Json = any;
type Status = "lolos" | "gagal";
interface Baris { no: string; langkah: string; status: Status; kode: string; ms: number; catatan: string[] }

const laporan: Baris[] = [];
let cfg: ReturnType<typeof gabungKoneksi>;
let kunci: Buffer | null = null;

// ── Tangkap respons mentah (tanpa mengubah konektor) ─────────
let mentah: string | null = null;
const fetchAsli = globalThis.fetch;
globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  const res = await fetchAsli(input, init);
  mentah = await res.clone().text();
  return res;
}) as typeof fetch;

function bacaMentah(): Json {
  if (mentah === null || !kunci) return null;
  try {
    const blok = ambilBlok(mentah);
    return JSON.parse(blok !== null ? dekripsi(blok, kunci) : mentah.trim());
  } catch {
    return { _bukanJson: mentah.slice(0, 200) };
  }
}

// ── Bentuk & selisih kontrak ────────────────────────────────
const def = (s: Json) => s?._zod?.def;
function buka(s: Json): Json {
  let d = def(s);
  while (d && ["optional", "nullable", "default", "prefault", "catch", "readonly", "nonoptional"].includes(d.type)) {
    s = d.innerType;
    d = def(s);
  }
  // preprocess = pipe(transform → skema) · .transform() = pipe(skema → transform)
  if (d?.type === "pipe") return buka(def(d.out)?.type === "transform" ? d.in : d.out);
  return s;
}

/** Kunci respons yang tidak dideklarasikan kontrak (diterima diam-diam oleh `.passthrough()`). */
function kunciLuarKontrak(skema: Json, nilai: Json, jalur = ""): string[] {
  let d = def(buka(skema));
  if (!d || nilai === null || typeof nilai !== "object") return [];
  if (d.type === "union") {
    // Pilih cabang yang sejenis dengan nilai (tuple/array vs objek).
    const jenis = Array.isArray(nilai) ? ["tuple", "array"] : ["object"];
    d = d.options.map((o: Json) => def(buka(o))).find((od: Json) => jenis.includes(od?.type));
    if (!d) return [];
  }
  if (d.type === "array" && Array.isArray(nilai)) return nilai.length ? kunciLuarKontrak(d.element, nilai[0], `${jalur}[0]`) : [];
  if (d.type !== "object" || Array.isArray(nilai)) return [];
  return Object.entries(nilai).flatMap(([k, v]) => {
    const p = jalur ? `${jalur}.${k}` : k;
    return k in d.shape ? kunciLuarKontrak(d.shape[k], v, p) : [p];
  });
}

function bentuk(v: Json, d = 0): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return v.length ? `[${bentuk(v[0], d + 1)}${v.length > 1 ? ` …×${v.length}` : ""}]` : "[]";
  if (typeof v === "object") return d >= 3 ? "{…}" : `{${Object.entries(v).map(([k, x]) => `${k}:${bentuk(x, d + 1)}`).join(", ")}}`;
  return typeof v;
}

const RAHASIA = /nik|kartu|coder_nm|nama_pasien|sitb/i;
function samarkan(v: Json, k = ""): Json {
  if (Array.isArray(v)) return v.map((x) => samarkan(x));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, samarkan(x, kk)]));
  if (v !== null && RAHASIA.test(k)) return "[disamarkan]";
  if (typeof v === "string" && /^\d{16}$/.test(v)) return "[16 digit]";
  return v;
}

// ── Pencatat langkah ────────────────────────────────────────
function catat(b: Baris) {
  laporan.push(b);
  const tanda = b.status === "lolos" ? "✓" : "✗";
  console.log(`${tanda} ${b.no.padEnd(3)} ${b.langkah.padEnd(38)} ${b.kode.padEnd(12)} ${String(b.ms).padStart(5)} ms`);
  for (const c of b.catatan) console.log(`        ${c.length > 400 ? `${c.slice(0, 400)} …` : c}`);
}

function periksa(no: string, langkah: string, ok: boolean, catatan: string[]) {
  catat({ no, langkah, status: ok ? "lolos" : "gagal", kode: ok ? "cocok" : "TIDAK COCOK", ms: 0, catatan });
}

async function panggil(no: string, langkah: string, method: Json, data: Json, meta: Record<string, string> = {}, harapGalat: string[] = []) {
  mentah = null;
  const h = await panggilEklaim(cfg, method, data, meta);
  const json = bacaMentah();
  const catatan: string[] = [];
  if (h.ok) {
    const luar = kunciLuarKontrak(KONTRAK[method as keyof typeof KONTRAK].respons, json);
    if (luar.length) catatan.push(`kunci di luar kontrak: ${luar.join(", ")}`);
  } else {
    const asli = h.error.jenis === "bisnis" && h.error.pesanAsli && h.error.pesanAsli !== h.error.pesan ? ` — asli: "${h.error.pesanAsli}"` : "";
    catatan.push(`${h.error.jenis}: ${h.error.pesan}${asli}`);
  }
  if (json) catatan.push(`bentuk: ${bentuk(json)}`);
  if (arg.simpan) {
    mkdirSync(arg.simpan, { recursive: true });
    const isi = { method, meta, data: samarkan(data), ok: h.ok, kode: h.ok ? h.kode : h.error.kode, respons: samarkan(json) };
    writeFileSync(path.join(arg.simpan, `${no}-${String(method)}.json`), `${JSON.stringify(isi, null, 2)}\n`);
  }
  // "*bisnis" = galat bisnis apa pun diterima (amplop sah, kode belum diketahui) — galat transport/kontrak tetap gagal.
  const sesuaiHarapan = h.ok || harapGalat.includes(h.error.kode) || (harapGalat.includes("*bisnis") && h.error.jenis === "bisnis");
  catat({ no, langkah, status: sesuaiHarapan ? "lolos" : "gagal", kode: h.ok ? h.kode : h.error.kode, ms: h.durasiMs, catatan });
  // Mode mock tidak lewat fetch → tak ada respons mentah; pakai hasil parse konektor untuk cek isi.
  return { h, json: json ?? (h.ok ? (h.respons as Json) : null) };
}

// ── Data uji sintetis ───────────────────────────────────────
/** Identitas sintetis dari cap waktu, atau dari No. RM uji lama (`--ulang UJIyymmddhhmmss`) agar bisa dipakai ulang. */
function identitasUji(t: Date, ulang?: string) {
  const lama = ulang ? /^UJI(\d{2})(\d{2})(\d{2})(\d{6})$/.exec(ulang) : null;
  if (ulang && !lama) throw new Error("--ulang harus No. RM uji berpola UJIyymmddhhmmss");
  const [tgl, jam] = waktuWs(t).split(" ");
  const [yy, m, d, hms] = lama ? lama.slice(1) : [tgl.slice(2, 4), tgl.slice(5, 7), tgl.slice(8, 10), jam.replaceAll(":", "")];
  return {
    nomor_sep: `9999R999${m}${yy}V${hms}`, // pola SEP 19 karakter, PPK fiktif 9999R999
    nomor_rm: `UJI${yy}${m}${d}${hms}`,
    nomor_kartu: `9999${d}${hms}0`,
    nama_pasien: "PASIEN UJI KONTRAK EHIS",
    tgl_lahir: "1985-06-15 00:00:00",
    gender: "1" as const,
  };
}

/** Kode pertama yang sah dari hasil pencarian (tuple `[deskripsi, kode]` atau objek iDRG). */
function pilihKode(json: Json, pdx: boolean): string | null {
  const data = json?.response?.data;
  if (!Array.isArray(data)) return null;
  for (const b of data) {
    if (Array.isArray(b) && typeof b[1] === "string") return b[1];
    if (b && typeof b === "object" && !Array.isArray(b)) {
      const kode = b.code ?? b.kode;
      if (!kode || String(b.validcode ?? "1") !== "1") continue;
      if (pdx && b.accpdx !== undefined && String(b.accpdx).toUpperCase() !== "Y") continue;
      return String(kode);
    }
  }
  return null;
}

/** Jalur kunci yang namanya cocok pola (mis. /sitb/i) — mencatat letak data yang belum ada di kontrak. */
function cariKunci(json: Json, pola: RegExp, jalur = ""): string[] {
  if (!json || typeof json !== "object") return [];
  return Object.entries(json).flatMap(([k, v]) => {
    const di = jalur ? `${jalur}.${k}` : k;
    return [...(pola.test(k) ? [di] : []), ...cariKunci(v, pola, di)];
  });
}

async function bersihkan(nomorSep: string, nomorRm: string | undefined, nik: string) {
  const klaim = await panggil("E1", "Hapus klaim uji", METHOD.deleteClaim, { nomor_sep: nomorSep, coder_nik: nik }, {}, ["E2004"]);
  const pasien = nomorRm ? await panggil("E2", "Hapus pasien uji", METHOD.deletePatient, { nomor_rm: nomorRm, coder_nik: nik }) : null;
  if (!klaim.h.ok && klaim.h.error.kode !== "E2004" || (pasien && !pasien.h.ok)) {
    const rm = nomorRm ? ` --rm ${nomorRm}` : "";
    console.log(`\n  ⚠ Data uji TERTINGGAL di E-Klaim dev. Sesudah penyebabnya beres, jalankan:`);
    console.log(`    npm run eklaim:uji-kontrak -- --koder ${arg.koder ?? "<username>"} --hapus ${nomorSep}${rm}`);
  }
}

async function nikKoder(db: InstanceType<typeof pg.Client> | null): Promise<{ nik: string; sumber: string } | null> {
  if (arg.koder) {
    if (!db) throw new Error("DATABASE_URL kosong — NIK koder tidak bisa dibaca dari akun");
    const r = await db.query(
      "SELECT p.nik_enc FROM auth.users u JOIN master.pegawai p ON p.id = u.pegawai_id AND p.deleted_at IS NULL WHERE u.username = $1",
      [arg.koder],
    );
    if (!r.rows[0]?.nik_enc) throw new Error(`Akun "${arg.koder}" tidak ada atau belum tertaut ke pegawai ber-NIK`);
    const nik = decryptPii(r.rows[0].nik_enc).replace(/\D/g, "");
    if (!/^\d{16}$/.test(nik)) throw new Error(`NIK pegawai akun "${arg.koder}" bukan 16 digit`);
    return { nik, sumber: `pegawai akun "${arg.koder}"` };
  }
  const env = (process.env.EKLAIM_UJI_KODER_NIK ?? "").replace(/\D/g, "");
  if (!env) return null;
  if (!/^\d{16}$/.test(env)) throw new Error("EKLAIM_UJI_KODER_NIK bukan 16 digit");
  return { nik: env, sumber: "env EKLAIM_UJI_KODER_NIK" };
}

function ringkas(): number {
  const gagal = laporan.filter((b) => b.status === "gagal");
  console.log(`\n${laporan.length - gagal.length}/${laporan.length} langkah lolos${gagal.length ? ` · gagal: ${gagal.map((b) => b.no).join(", ")}` : ""}`);
  if (arg.simpan) console.log(`Respons tersamar disimpan di ${path.resolve(arg.simpan)}`);
  return gagal.length ? 1 : 0;
}

// ── Alur ────────────────────────────────────────────────────
async function main(): Promise<number> {
  if (arg.bantuan) {
    console.log("Lihat komentar di kepala scripts/eklaim-uji-kontrak.mts untuk cara pakai.");
    return 0;
  }
  const env = getEklaimEnv();
  if (env.mode === "prod") {
    console.error("Ditolak: EKLAIM_MODE=prod. Uji kontrak hanya untuk instance E-Klaim dev (EKL-R7).");
    return 2;
  }

  const db = process.env.DATABASE_URL ? new pg.Client({ connectionString: process.env.DATABASE_URL }) : null;
  await db?.connect();
  try {
    const row = db ? (await db.query("SELECT base_url, kunci_enc, kode_tarif, bulan_wajib_rme FROM eklaim.konfigurasi WHERE id = 'eklaim'")).rows[0] : null;
    let kunciDb: string | null = null;
    try {
      kunciDb = row?.kunci_enc ? decryptPii(row.kunci_enc) : null;
    } catch {
      kunciDb = null;
    }
    cfg = gabungKoneksi(env, row ? { baseUrl: row.base_url, kunciHex: kunciDb, kodeTarif: row.kode_tarif, bulanWajibRme: row.bulan_wajib_rme } : null);
    const koder = await nikKoder(db);

    console.log("— Konfigurasi —");
    console.log(`mode        : ${cfg.mode}${cfg.mode === "mock" ? " (latihan — ws.php tiruan, tanpa jaringan)" : ""}`);
    console.log(`ws.php      : ${cfg.baseUrl ?? "-"}${row?.base_url ? " (konfigurasi DB)" : ""}`);
    console.log(`kunci       : ${kunciDb ? "konfigurasi DB" : env.kunciHex ? "env" : cfg.mode === "mock" ? "tiruan" : "KOSONG"}`);
    console.log(`kode tarif  : ${cfg.kodeTarif ?? "(KOSONG — grouper dev/prod menolak E2014; isi EKLAIM_KODE_TARIF)"}`);
    console.log(`NIK koder   : ${koder ? `terbaca dari ${koder.sumber}` : "(tidak ada — hanya langkah baca)"}`);
    if (!cfg.dikonfigurasi) {
      console.error("\nBerhenti: URL ws.php atau kunci 64-hex belum ada.");
      return 2;
    }
    kunci = kunciDariHex(cfg.kunciHex);
    console.log("\n— A. Baca (tanpa efek) —");

    await panggil("A1", "Amplop & kunci (search_diagnosis)", METHOD.searchDiagnosis, { keyword: "A09" });
    const cariPdx = await panggil("A2", "Cari diagnosis iDRG (utama)", METHOD.searchDiagnosisInagrouper, { keyword: "A09" });
    const cariSdx = await panggil("A3", "Cari diagnosis iDRG (sekunder)", METHOD.searchDiagnosisInagrouper, { keyword: "E86" });
    const cariPx = await panggil("A4", "Cari prosedur iDRG", METHOD.searchProceduresInagrouper, { keyword: "87.44" });
    await panggil("A5", "Cari prosedur INA-CBG", METHOD.searchProcedures, { keyword: "87.44" });
    if (arg["baca-saja"]) return ringkas();

    if (!koder) {
      console.error("\nLangkah tulis butuh NIK koder: --koder <username> atau env EKLAIM_UJI_KODER_NIK.");
      return ringkas() || 2;
    }
    if (arg.hapus) {
      console.log("\n— E. Bersihkan klaim uji —");
      await bersihkan(arg.hapus, arg.rm, koder.nik);
      return ringkas();
    }

    const uji = identitasUji(new Date(), arg.ulang);
    // Tidak ada method tanpa efek yang memeriksa NIK koder: delete_claim/set_claim_data memeriksa SEP LEBIH
    // DULU (teruji dev 2026-12-04 — SEP fiktif dijawab E2004 walau NIK belum terdaftar). NIK baru terbukti di C2.
    console.log(`\n— B. Data uji — SEP ${uji.nomor_sep} · RM ${uji.nomor_rm}`);
    console.log("  NIK koder harus sudah terdaftar di E-Klaim (Setup → Pengguna); bila belum, C2 gagal E2006 dan data uji tertinggal.");

    const pdx = pilihKode(cariPdx.json, true) ?? "A09.9";
    const sdx = pilihKode(cariSdx.json, false) ?? "E86";
    const px = pilihKode(cariPx.json, false) ?? "87.44";
    const masuk = waktuWs(new Date(Date.now() - 26 * 3_600_000));
    const pulang = waktuWs(new Date(Date.now() - 25 * 3_600_000));
    const tarif = Object.fromEntries(Object.keys(TarifRsWs.shape).map((k) => [k, 0]));
    Object.assign(tarif, { konsultasi: 150_000, laboratorium: 85_000, obat: 42_000 });
    const dataKlaim = {
      nomor_sep: uji.nomor_sep,
      nomor_kartu: uji.nomor_kartu,
      tgl_masuk: masuk,
      tgl_pulang: pulang,
      cara_masuk: "gp" as const,
      jenis_rawat: "2" as const,
      kelas_rawat: "3" as const,
      upgrade_class_ind: "0" as const,
      sistole: 120,
      diastole: 80,
      discharge_status: "1" as const,
      tarif_rs: tarif,
      nama_dokter: "dr. Uji Kontrak",
      ...(cfg.kodeTarif ? { kode_tarif: cfg.kodeTarif } : {}),
      payor_id: "3",
      payor_cd: "JKN",
      coder_nik: koder.nik,
    };

    let dibuat = false;
    try {
      console.log("\n— C. Tulis (langkah 1) —");
      // SEP sudah jadi klaim (E2007 di dev; E2003 di katalog lama) → dipakai ulang, seperti adopsi buatKlaim.
      const nc = await panggil("C1", "Buat klaim (new_claim)", METHOD.newClaim, {
        nomor_kartu: uji.nomor_kartu,
        nomor_sep: uji.nomor_sep,
        nomor_rm: uji.nomor_rm,
        nama_pasien: uji.nama_pasien,
        tgl_lahir: uji.tgl_lahir,
        gender: uji.gender,
      }, {}, ["E2003", "E2007"]);
      if (!nc.h.ok && nc.h.error.kelas !== "duplikat") return ringkas();
      dibuat = true;
      const sc = await panggil("C2", "Data klaim (set_claim_data)", METHOD.setClaimData, dataKlaim, { nomor_sep: uji.nomor_sep });
      if (!sc.h.ok && ["E2005", "E2006"].includes(sc.h.error.kode)) {
        console.log("  → NIK koder belum terdaftar di E-Klaim dev — koding tetap diuji (tidak memakai NIK); data klaim tidak tersimpan.");
      }
      await kodingDanBacaBalik();
      if (!arg["tanpa-sitb"]) await sitb();
      if (!arg["tanpa-grouping"] && (await groupingIdrg())) {
        if (!arg["tanpa-inacbg"]) await inacbg();
        await reeditIdrg();
      }
    } finally {
      if (dibuat && arg.pertahankan) {
        console.log(`\nKlaim uji DIPERTAHANKAN. Hapus nanti: npm run eklaim:uji-kontrak -- --koder ${arg.koder ?? "<username>"} --hapus ${uji.nomor_sep} --rm ${uji.nomor_rm}`);
      } else if (dibuat) {
        console.log("\n— E. Bersihkan —");
        await bersihkan(uji.nomor_sep, uji.nomor_rm, koder.nik);
      }
    }
    return ringkas();

    async function kodingDanBacaBalik() {
      const dxNotasi = `${pdx}#${sdx}`;
      const pxNotasi = `${px}+2`;
      const metaSep = { nomor_sep: uji.nomor_sep };
      await panggil("C3", `Koding dx iDRG ${dxNotasi}`, METHOD.idrgDiagnosaSet, { diagnosa: dxNotasi }, metaSep);
      await panggil("C4", `Koding px iDRG ${pxNotasi}`, METHOD.idrgProcedureSet, { procedure: pxNotasi }, metaSep);

      console.log("\n— D. Baca balik —");
      const dg = await panggil("D1", "Baca dx iDRG", METHOD.idrgDiagnosaGet, { nomor_sep: uji.nomor_sep });
      const dxTerima = String(dg.json?.data?.string ?? "");
      periksa("D1c", "dx tersimpan = dx dikirim", dxTerima === dxNotasi, [`kirim "${dxNotasi}" · terima "${dxTerima}"`]);
      const pg2 = await panggil("D2", "Baca px iDRG", METHOD.idrgProcedureGet, { nomor_sep: uji.nomor_sep });
      const pxTerima = String(pg2.json?.data?.string ?? "");
      periksa("D2c", "px tersimpan = px dikirim", pxTerima === pxNotasi, [`kirim "${pxNotasi}" · terima "${pxTerima}"`]);

      const cd = await panggil("D3", "Baca data klaim (get_claim_data)", METHOD.getClaimData, { nomor_sep: uji.nomor_sep });
      const terima: Json = cd.json?.response?.data ?? {};
      // get_claim_data mengembalikan tanggal `dd/mm/yyyy` tanpa jam → bandingkan dalam format itu.
      // E-Klaim menyimpan nama_dokter dalam huruf kapital (teruji dev 2026-12-05) → bandingkan tanpa beda kapital.
      const sebagaiTerima = (k: string, v: unknown) =>
        k.startsWith("tgl_") ? String(v).replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, "$3/$2/$1") : k === "nama_dokter" ? String(v).toUpperCase() : String(v);
      const beda = (["nomor_sep", "tgl_masuk", "tgl_pulang", "jenis_rawat", "kelas_rawat", "cara_masuk", "discharge_status", "nama_dokter"] as const)
        .filter((k) => k in terima && (k === "nama_dokter" ? String(terima[k]).toUpperCase() : String(terima[k])) !== sebagaiTerima(k, dataKlaim[k]))
        .map((k) => `${k}: kirim "${dataKlaim[k]}" ≠ terima "${terima[k]}"`);
      const tidakAda = ["tgl_masuk", "jenis_rawat", "kelas_rawat"].filter((k) => !(k in terima)).map((k) => `${k}: tidak ada di respons`);
      const tarifBeda = terima.tarif_rs && typeof terima.tarif_rs === "object"
        ? Object.entries(tarif).filter(([k, v]) => k in terima.tarif_rs && Number(terima.tarif_rs[k]) !== v).map(([k, v]) => `tarif_rs.${k}: kirim ${v} ≠ terima ${terima.tarif_rs[k]}`)
        : ["tarif_rs: tidak ada / bukan objek di respons"];
      const semua = [...beda, ...tidakAda, ...tarifBeda];
      periksa("D3c", "data klaim tersimpan = dikirim", semua.length === 0, semua.length ? semua : ["8 isian + 18 tarif_rs sama"]);
    }

    /** J1–J3 — validasi SITB lalu dibatalkan lagi (C-M33/C-M34). */
    async function sitb() {
      console.log("\n— J. Validasi SITB (C-A20) —");
      const fiktif = !arg.sitb;
      const sep = { nomor_sep: uji.nomor_sep };
      const v = await panggil(
        "J1",
        `Validasi SITB (sitb_validate)${fiktif ? " — nomor fiktif (galat bisnis diterima)" : ""}`,
        METHOD.sitbValidate,
        { ...sep, nomor_register_sitb: arg.sitb ?? "000000000000" },
        {},
        fiktif ? ["*bisnis"] : [],
      );
      if (v.h.ok) {
        periksa("J1c", "status validasi", true, [`status "${v.json?.response?.status ?? "-"}"`]);
        const cd = await panggil("J2", "Baca data klaim sesudah validasi SITB", METHOD.getClaimData, sep);
        const letak = cariKunci(cd.json?.response?.data, /sitb/i);
        periksa("J2c", "dicatat: kunci SITB di get_claim_data", true, [letak.length ? letak.join(", ") : "tidak ada kunci ber-'sitb'"]);
      } else {
        // Galat yang menyebut parameter/field = indikasi nama field `nomor_register_sitb` salah (kontrak [verifikasi]).
        const e = v.h.error;
        const pesan = e.jenis === "bisnis" && e.pesanAsli && e.pesanAsli !== e.pesan ? `${e.pesan} — asli: "${e.pesanAsli}"` : e.pesan;
        periksa("J1c", "nama field nomor_register_sitb dikenali (indikasi)", !/param|field|lengkap|required|nomor_register/i.test(pesan), [`${e.kode}: ${pesan}`]);
      }
      await panggil("J3", "Batal validasi SITB (sitb_invalidate)", METHOD.sitbInvalidate, sep, {}, v.h.ok ? [] : ["*bisnis"]);
    }

    /** Status tahap iDRG di get_claim_data (C-M24: `grouper.response_idrg.status_cd`). */
    async function statusIdrg(no: string, langkah: string, harap: string) {
      const cd = await panggil(no, langkah, METHOD.getClaimData, { nomor_sep: uji.nomor_sep });
      const st = cd.json?.response?.data?.grouper?.response_idrg?.status_cd;
      periksa(`${no}c`, `status iDRG = ${harap}`, String(st ?? "") === harap, [`terima "${st ?? "-"}"`]);
    }

    /** G1–G4. true = iDRG final, jadi fase H & reedit iDRG bisa berjalan. */
    async function groupingIdrg(): Promise<boolean> {
      console.log("\n— G. Grouping iDRG (langkah 2) —");
      const sep = { nomor_sep: uji.nomor_sep };
      const g1 = await panggil("G1", "Grouping iDRG stage 1", METHOD.grouper, sep, { stage: "1", grouper: "idrg" });
      if (!g1.h.ok) return false;
      // Letak hasil di amplop belum pasti (C-M09) — cari di tingkat atas lalu di `response`.
      const r: Json = g1.json?.response_idrg ?? g1.json?.response?.response_idrg ?? {};
      const drg = String(r.drg_code ?? "");
      const opsi: string[] = Array.isArray(r.topup_options) ? r.topup_options.map((o: Json) => String(o?.code ?? "")).filter(Boolean) : [];
      periksa("G1c", "hasil berisi drg_code", drg !== "", [
        `drg ${drg || "-"} · mdc ${r.mdc_number ?? "-"} · cw ${r.cost_weight ?? "-"} · tarif ${r.total_tarif ?? "-"} · status ${r.status_cd ?? "-"} · top-up ${opsi.length}`,
      ]);
      if (opsi.length) {
        await panggil("G2", `Grouping iDRG stage 2 (top-up ${opsi[0]})`, METHOD.grouper, { ...sep, topup_codes: opsi[0] }, { stage: "2", grouper: "idrg" });
      }
      // Hasil berawalan 36 = ungroupable (C-E2) → final memang harus ditolak.
      const ungroupable = drg.startsWith("36");
      const fin = await panggil("G3", `Final iDRG${ungroupable ? " (harap ditolak: 36…)" : ""}`, METHOD.idrgGrouperFinal, sep, {}, ungroupable ? ["E2063", "E2016"] : []);
      if (!fin.h.ok) return false;
      await statusIdrg("G4", "Baca status sesudah final", "final");
      return true;
    }

    /** G5–G7 — buka iDRG; nasib koding & hasil INA-CBG dicatat (EHIS menggugurkannya, C-SM). */
    async function reeditIdrg() {
      console.log("\n— G. Buka iDRG —");
      await panggil("G5", "Buka final iDRG (reedit)", METHOD.idrgGrouperReedit, { nomor_sep: uji.nomor_sep });
      await statusIdrg("G6", "Baca status sesudah reedit", "normal");
      const k = await kodingInacbg("G7", "INA-CBG sesudah reedit iDRG");
      periksa("G7c", "dicatat: koding & hasil INA-CBG", true, [`diagnosa "${k.dx}" · procedure "${k.px}" · cbg "${k.cbg || "-"}"`]);
    }

    /** Koding & hasil INA-CBG tersimpan (C-M24: `diagnosa`/`procedure` = kode INA-CBG). */
    async function kodingInacbg(no: string, langkah: string) {
      const cd = await panggil(no, langkah, METHOD.getClaimData, { nomor_sep: uji.nomor_sep });
      const d: Json = cd.json?.response?.data ?? {};
      return {
        dx: String(d.diagnosa ?? ""),
        px: String(d.procedure ?? ""),
        status: String(d.grouper?.response_inacbg?.status_cd ?? ""),
        cbg: String(d.grouper?.response_inacbg?.cbg?.code ?? ""),
      };
    }

    /** I1–I5 — final klaim, cetak, lalu dibuka lagi (TIDAK dikirim). Status di `klaim_status_cd` (C-M24). */
    async function finalKlaim(ungroupable: boolean) {
      console.log("\n— I. Final klaim (langkah 4) —");
      const sep = { nomor_sep: uji.nomor_sep };
      const statusKlaim = async (no: string, langkah: string, harap: string) => {
        const cd = await panggil(no, langkah, METHOD.getClaimData, sep);
        const st = String(cd.json?.response?.data?.klaim_status_cd ?? "");
        periksa(`${no}c`, `klaim_status_cd = ${harap}`, st === harap, [`terima "${st || "-"}"`]);
      };
      // EHIS menolak final klaim untuk hasil X… sendiri; di sini dicatat apakah E-Klaim juga menolak
      // (dev 2026-12-05: E2016 "CBG Code invalid. Tidak bisa final"; katalog: E2063).
      const fin = await panggil("I1", `Final klaim (claim_final)${ungroupable ? " — hasil X…, E2016/E2063 bila ditolak" : ""}`, METHOD.claimFinal, { ...sep, coder_nik: koder.nik }, {}, ungroupable ? ["E2016", "E2063"] : []);
      if (!fin.h.ok) {
        // Tanpa final: catat galat E-Klaim untuk cetak klaim yang belum final (service menarik tahap bila kelas tahap).
        await panggil("I3", "Cetak klaim belum final (galat diterima)", METHOD.claimPrint, sep, {}, ["*bisnis"]);
        return;
      }
      await statusKlaim("I2", "Baca status sesudah final klaim", "final");
      // C-A17 — cetak selagi final; isi base64 harus PDF (isi berkas tidak dicetak ke konsol).
      const cetak = await panggil("I3", "Cetak klaim (claim_print)", METHOD.claimPrint, sep);
      if (cetak.h.ok) {
        const b64 = String((cetak.h.respons as { data?: unknown }).data ?? "");
        const pdf = Buffer.from(b64.trim().replace(/^data:[^,]*,/, ""), "base64");
        periksa("I3c", "isi claim_print = PDF", pdf.subarray(0, 5).toString("latin1") === "%PDF-", [`${pdf.length.toLocaleString("id-ID")} byte`]);
      }
      await panggil("I4", "Buka final klaim (reedit_claim)", METHOD.reeditClaim, sep);
      await statusKlaim("I5", "Baca status sesudah buka final", "normal");
    }

    async function inacbg() {
      console.log("\n— H. INA-CBG (langkah 3) —");
      // Letak nomor_sep untuk method INA-CBG belum teruji → dikirim di data + metadata, seperti aplikasi.
      const sep = { nomor_sep: uji.nomor_sep };
      const im = await panggil("H1", "Import iDRG → INA-CBG", METHOD.idrgToInacbgImport, sep, sep, ["E2101"]);
      if (!im.h.ok && im.h.error.kode !== "E2101") return;
      const k1 = await kodingInacbg("H2", "Baca koding INA-CBG sesudah import");
      const adaDx = k1.dx !== "" && k1.dx !== "#";
      periksa("H2c", "koding INA-CBG terisi", adaDx, [`diagnosa "${k1.dx}" · procedure "${k1.px}"`]);
      if (!adaDx) return;

      // Kirim ulang hasil import apa adanya: menguji letak nomor_sep & apakah kode IM diterima saat simpan.
      await panggil("H3", `Koding dx INA-CBG ${k1.dx}`, METHOD.inacbgDiagnosaSet, { ...sep, diagnosa: k1.dx }, sep, ["E2101"]);
      if (k1.px && k1.px !== "#") {
        await panggil("H4", `Koding px INA-CBG ${k1.px}`, METHOD.inacbgProcedureSet, { ...sep, procedure: k1.px }, sep, ["E2101"]);
      }

      const g1 = await panggil("H5", "Grouping INA-CBG stage 1", METHOD.grouper, sep, { stage: "1", grouper: "inacbg" }, ["E2101"]);
      if (!g1.h.ok) return;
      const r: Json = g1.json?.response_inacbg ?? g1.json?.response?.response_inacbg ?? {};
      const cbg = String(r.cbg?.code ?? "");
      const opsi: string[] = Array.isArray(r.special_cmg_option) ? r.special_cmg_option.map((o: Json) => String(o?.code ?? "")).filter(Boolean) : [];
      const alt = Array.isArray(r.tarif_alt) ? r.tarif_alt.length : "-";
      periksa("H5c", "hasil berisi cbg.code", cbg !== "", [
        `cbg ${cbg || "-"} · tarif ${r.cbg?.tariff ?? "-"} · sub-akut ${r.sub_acute?.tariff ?? "-"} · kronis ${r.chronic?.tariff ?? "-"} · kelas ${r.kelas ?? "-"} · versi ${r.inacbg_version ?? "-"} · status ${r.status_cd ?? "-"} · special CMG ${opsi.length} · tarif_alt ${alt}`,
      ]);
      if (opsi.length) {
        await panggil("H6", `Grouping INA-CBG stage 2 (special CMG ${opsi[0]})`, METHOD.grouper, { ...sep, special_cmg: opsi[0] }, { stage: "2", grouper: "inacbg" });
      }
      // CBG berawalan X = ungroupable → final memang harus ditolak.
      const ungroupable = cbg.toUpperCase().startsWith("X");
      const fin = await panggil("H7", `Final INA-CBG${ungroupable ? " (harap ditolak: X…)" : ""}`, METHOD.inacbgGrouperFinal, sep, sep, ungroupable ? ["E2063", "E2016"] : []);
      if (!fin.h.ok) return;
      const k2 = await kodingInacbg("H8", "Baca status sesudah final INA-CBG");
      periksa("H8c", "status INA-CBG = final", k2.status === "final", [`terima "${k2.status || "-"}"`]);
      await finalKlaim(ungroupable);
      await panggil("H9", "Buka final INA-CBG (reedit)", METHOD.inacbgGrouperReedit, sep, sep);
      const k3 = await kodingInacbg("H10", "Baca status sesudah reedit INA-CBG");
      periksa("H10c", "status normal, hasil tetap", k3.status === "normal" && k3.cbg === cbg, [`status "${k3.status || "-"}" · cbg "${k3.cbg || "-"}"`]);
    }
  } finally {
    await db?.end();
  }
}

process.exitCode = await main().catch((e: unknown) => {
  console.error(`Galat: ${e instanceof Error ? e.message : String(e)}`);
  return 2;
});
