// Store data contoh — berkas klaim (C-A26). Meniru BFF /api/v1/eklaim/klaim/:id/berkas di memori browser:
// status sumber RME diturunkan dari klaim contoh, tarik menghasilkan PDF satu halaman berlabel DATA CONTOH,
// unggah menyimpan Blob apa adanya. Hilang saat halaman dimuat ulang.

import { ApiError, type BerkasUnduhan } from "@/lib/api/client";
import {
  BATAS_UKURAN_BERKAS,
  type BerkasDTO,
  type BerkasKlaimDTO,
  type JenisTarik,
  type JenisUnggah,
  type SumberDokumenDTO,
  type TarikSemuaHasilDTO,
  type UbahBerkasInput,
} from "@/lib/schemas/eklaim/berkas";
import { KODER_SESI, getKlaimContoh } from "./storeContoh";

type Simpanan = BerkasDTO & { blob: Blob };
const store = new Map<string, Simpanan[]>();
let nomor = 0;

const daftar = (klaimId: string) => store.get(klaimId) ?? store.set(klaimId, []).get(klaimId)!;
const tanpaBlob = ({ blob: _b, ...dto }: Simpanan): BerkasDTO => dto;

const teksPdf = (s: string) => s.replace(/[^\x20-\x7E]/g, "?").replace(/([\\()])/g, "\\$1");

function pdfContoh(judul: string, baris: string[]): Blob {
  const isi = `BT /F1 12 Tf 56 780 Td 18 TL ${[judul.toUpperCase(), "DATA CONTOH - bukan rekam medis", "", ...baris].map((b) => `(${teksPdf(b)}) Tj T*`).join(" ")} ET`;
  const pdf = [
    "%PDF-1.4",
    "1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj",
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj",
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj",
    `4 0 obj<</Length ${isi.length}>>stream\n${isi}\nendstream endobj`,
    "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj",
    "trailer<</Root 1 0 R>>",
    "%%EOF",
  ].join("\n");
  return new Blob([pdf], { type: "application/pdf" });
}

const JUDUL: Record<JenisTarik, string> = {
  sep: "Surat Elegibilitas Peserta (SEP)",
  resume_medis: "Resume Medis",
  laboratorium: "Hasil Pemeriksaan Laboratorium",
  radiologi: "Hasil Pemeriksaan Radiologi",
  cppt: "CPPT",
  triase: "Triase IGD",
  tagihan: "Rincian Tagihan & Kuitansi",
  klaim_eklaim: "Lembar Klaim E-Klaim",
};

function sumberContoh(klaimId: string): Omit<SumberDokumenDTO, "berkasId" | "berubah">[] {
  const k = getKlaimContoh(klaimId);
  const ri = k.jenisRawat === "RI";
  const igd = k.episode.some((e) => e.unit === "IGD");
  const final = k.tahap === "Final" || k.tahap === "Terkirim";
  return [
    { jenis: "sep", status: "tersedia", ringkas: `Terbit · ${ri ? "Rawat Inap" : "Rawat Jalan"}`, wajib: true },
    { jenis: "resume_medis", status: "tersedia", ringkas: "Ditandatangani DPJP", wajib: true },
    { jenis: "laboratorium", status: "tersedia", ringkas: "3 pemeriksaan tervalidasi", wajib: true },
    { jenis: "radiologi", status: "tidak_ada", ringkas: "Tidak ada pemeriksaan radiologi di episode ini", wajib: false },
    ri
      ? { jenis: "cppt", status: "tersedia", ringkas: "12 catatan (8 perawat, 4 dokter)", wajib: true }
      : { jenis: "cppt", status: "tidak_ada", ringkas: "Tidak ada catatan CPPT", wajib: false },
    igd
      ? { jenis: "triase", status: "tersedia", ringkas: "P2 · saat masuk IGD", wajib: true }
      : { jenis: "triase", status: "tidak_ada", ringkas: "Episode tidak melalui IGD", wajib: false },
    { jenis: "tagihan", status: "tersedia", ringkas: `Rp ${k.tarifRsBruto.toLocaleString("id-ID")}`, wajib: true },
    final
      ? { jenis: "klaim_eklaim", status: "tersedia", ringkas: "Klaim final", wajib: true }
      : { jenis: "klaim_eklaim", status: "belum_siap", ringkas: "Tersedia sesudah final klaim", wajib: true },
  ];
}

export function listBerkasContoh(klaimId: string): BerkasKlaimDTO {
  const berkas = daftar(klaimId);
  const sumber = sumberContoh(klaimId).map((s) => {
    const b = berkas.find((x) => x.jenis === s.jenis && x.sumber !== "unggahan");
    return { ...s, berkasId: b?.id ?? null, berubah: false };
  });
  return { sumber, berkas: berkas.map(tanpaBlob) };
}

function tarikSatu(klaimId: string, jenis: JenisTarik) {
  const s = sumberContoh(klaimId).find((x) => x.jenis === jenis)!;
  if (s.status !== "tersedia") throw new ApiError("FORBIDDEN_STATE", `${JUDUL[jenis]} belum bisa ditarik — ${s.ringkas.toLowerCase()}`, 409);
  const k = getKlaimContoh(klaimId);
  const blob = pdfContoh(JUDUL[jenis], [`Pasien ${k.pasien.nama} - RM ${k.pasien.noRm}`, `No. SEP ${k.noSep}`, s.ringkas]);
  const kini = new Date().toISOString();
  const berkas = daftar(klaimId);
  const lama = berkas.find((x) => x.jenis === jenis && x.sumber !== "unggahan");
  if (lama) {
    Object.assign(lama, { blob, ukuran: blob.size, versi: lama.versi + 1, diperbaruiOleh: KODER_SESI, diperbaruiAt: kini, sumberRingkas: s.ringkas });
    return;
  }
  berkas.unshift({
    id: `berkas-contoh-${++nomor}`,
    jenis,
    sumber: jenis === "klaim_eklaim" ? "eklaim" : "rme",
    namaFile: `${jenis.replace(/_/g, "-")}-${k.noSep}.pdf`,
    mime: "application/pdf",
    ukuran: blob.size,
    hashPendek: Math.random().toString(16).slice(2, 14).padEnd(12, "0"),
    keterangan: null,
    versi: 1,
    sumberRingkas: s.ringkas,
    tteStatus: jenis === "resume_medis" ? "ber_tte" : null,
    dibuatOleh: KODER_SESI,
    dibuatAt: kini,
    diperbaruiOleh: null,
    diperbaruiAt: kini,
    berubahDiRme: false,
    blob,
  });
}

export function tarikBerkasContoh(klaimId: string, jenis: JenisTarik): BerkasKlaimDTO {
  tarikSatu(klaimId, jenis);
  return listBerkasContoh(klaimId);
}

export function tarikSemuaContoh(klaimId: string): TarikSemuaHasilDTO {
  const awal = listBerkasContoh(klaimId);
  const ditarik: JenisTarik[] = [];
  for (const s of awal.sumber) {
    if (s.status !== "tersedia" || s.berkasId) continue;
    tarikSatu(klaimId, s.jenis);
    ditarik.push(s.jenis);
  }
  return { berkas: listBerkasContoh(klaimId), ditarik, dilewati: [] };
}

const MIME: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

export function unggahBerkasContoh(klaimId: string, form: FormData): BerkasKlaimDTO {
  const file = form.get("berkas");
  if (!(file instanceof File)) throw new ApiError("VALIDATION", "Pilih berkas yang akan diunggah", 400);
  if (file.size > BATAS_UKURAN_BERKAS) throw new ApiError("VALIDATION", "Ukuran berkas melebihi batas 10 MB — kecilkan atau pisah berkasnya", 400);
  const mime = MIME[file.name.split(".").pop()?.toLowerCase() ?? ""];
  if (!mime) throw new ApiError("VALIDATION", "Format berkas tidak didukung — unggah PDF, JPG, atau PNG", 400);
  const jenis = String(form.get("jenis") ?? "") as JenisUnggah;
  if (!jenis) throw new ApiError("VALIDATION", "Pilih jenis berkas", 400);
  const kini = new Date().toISOString();
  daftar(klaimId).unshift({
    id: `berkas-contoh-${++nomor}`,
    jenis,
    sumber: "unggahan",
    namaFile: file.name,
    mime,
    ukuran: file.size,
    hashPendek: Math.random().toString(16).slice(2, 14).padEnd(12, "0"),
    keterangan: String(form.get("keterangan") ?? "").trim() || null,
    versi: 1,
    sumberRingkas: null,
    tteStatus: null,
    dibuatOleh: KODER_SESI,
    dibuatAt: kini,
    diperbaruiOleh: null,
    diperbaruiAt: kini,
    berubahDiRme: false,
    blob: file.slice(0, file.size, mime),
  });
  return listBerkasContoh(klaimId);
}

function cari(klaimId: string, berkasId: string): Simpanan {
  const b = daftar(klaimId).find((x) => x.id === berkasId);
  if (!b) throw new ApiError("NOT_FOUND", "Berkas tidak ditemukan — mungkin sudah dihapus", 404);
  return b;
}

export function ubahBerkasContoh(klaimId: string, berkasId: string, input: UbahBerkasInput): BerkasDTO {
  const b = cari(klaimId, berkasId);
  if (input.jenis && b.sumber !== "unggahan") throw new ApiError("VALIDATION", "Jenis berkas yang ditarik dari RME atau E-Klaim tidak bisa diubah", 400);
  if (input.keterangan !== undefined) b.keterangan = input.keterangan?.trim() || null;
  if (input.jenis) b.jenis = input.jenis;
  b.diperbaruiOleh = KODER_SESI;
  b.diperbaruiAt = new Date().toISOString();
  return tanpaBlob(b);
}

export function hapusBerkasContoh(klaimId: string, berkasId: string): void {
  if (getKlaimContoh(klaimId).tahap === "Terkirim")
    throw new ApiError("FORBIDDEN_STATE", "Klaim sudah terkirim — berkas pendukungnya dikunci dan tidak bisa dihapus", 409);
  cari(klaimId, berkasId);
  store.set(klaimId, daftar(klaimId).filter((x) => x.id !== berkasId));
}

export function isiBerkasContoh(klaimId: string, berkasId: string): BerkasUnduhan {
  const b = cari(klaimId, berkasId);
  return { blob: b.blob, namaFile: b.namaFile };
}

