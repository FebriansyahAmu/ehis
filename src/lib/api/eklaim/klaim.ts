// Klien API modul E-Klaim (browser). Signatur = endpoint BFF /api/v1/eklaim/* (EKLAIM-WS-CONTRACTS §5):
//   C-A01 listKandidat · C-A02 listKlaim · C-A24 getPeriode · C-A03 buatKlaim · C-A04 getKlaim · C-A05 kirimUlangData ·
//   C-A06 simpanKodingIdrg · C-A07 groupingKlaim · C-A08 finalIdrg/reeditIdrg · C-A09 importInacbg ·
//   C-A10 simpanKodingInacbg · C-A11 finalInacbg/reeditInacbg · C-A12 finalKlaim/reeditKlaim · C-A13 kirimKlaim · C-A14 kirimKolektif ·
//   C-A25 getAntrean/prosesAntrean/ulangAntrean/batalAntrean ·
//   C-A20 validasiSitb/batalSitb · C-A17 unduhPdfKlaim ·
//   C-A15 segarkanStatusBpjs (WS) / catatStatusBpjs (manual) · C-A16 tarikDariEklaim · C-A18 hapusKlaim ·
//   C-A19 cariReferensiKode · C-A21 getKoneksi/ujiKoneksi · C-A22 getKonfigurasi/simpanKonfigurasi.
//
// Sumber data (NEXT_PUBLIC_EKLAIM_SUMBER):
//   server (bawaan) — BFF EHIS → konektor E-Klaim; mode konektor (mock/uji/prod) diatur env SERVER
//                     (EKLAIM_MODE), jadi beralih ke E-Klaim nyata tanpa mengubah klien ini.
//   contoh          — simulasi di memori browser (src/lib/eklaim/dataContoh), tanpa database.
// Ruang kerja dibangun bertahap: fitur yang sudah punya backend tercatat di FITUR_SERVER (`fiturTersedia`
// dipakai tampilan untuk membuka/mengunci aksi); fitur lain di mode server ditolak dengan pesan jelas.
// Browser TIDAK pernah memanggil server E-Klaim langsung (EKL-R2).

import { api, ApiError, type BerkasUnduhan } from "@/lib/api/client";
import type {
  AntreanKirimDTO,
  CatatStatusBpjsInput,
  GroupingInput,
  HapusKlaimInput,
  KandidatDTO,
  KandidatQuery,
  KirimKolektifHasilDTO,
  KlaimDetailDTO,
  KlaimListItemDTO,
  KlaimListQuery,
  KoneksiDTO,
  PeriodeDTO,
  ReferensiKodeDTO,
  ReferensiQuery,
  SimpanKodingInput,
  ValidasiSitbInput,
  VersiInput,
} from "@/lib/schemas/eklaim/klaim";
import type { KonfigurasiEklaimDTO, SimpanKonfigurasiHasilDTO, SimpanKonfigurasiInput } from "@/lib/schemas/eklaim/klaimInput";
import {
  aturUlangContoh,
  buatKlaimContoh,
  cariReferensiKodeContoh,
  catatStatusBpjsContoh,
  finalIdrgContoh,
  getKlaimContoh,
  groupingIdrgContoh,
  getKoneksiContoh,
  hapusKlaimContoh,
  kirimKlaimContoh,
  kirimUlangDataContoh,
  listKandidatContoh,
  listKlaimContoh,
  reeditIdrgContoh,
  simpanKodingIdrgContoh,
  tarikKlaimContoh,
} from "@/lib/eklaim/dataContoh/storeContoh";
import { aturUlangCatatanContoh } from "@/lib/eklaim/dataContoh/storeCatatanContoh";
import {
  finalInacbgContoh,
  groupingInacbgContoh,
  importInacbgContoh,
  reeditInacbgContoh,
  simpanKodingInacbgContoh,
} from "@/lib/eklaim/dataContoh/storeInacbgContoh";
import { finalKlaimContoh, reeditKlaimContoh } from "@/lib/eklaim/dataContoh/storeFinalContoh";
import { batalSitbContoh, validasiSitbContoh } from "@/lib/eklaim/dataContoh/storeSitbContoh";
import { cetakKlaimContoh } from "@/lib/eklaim/dataContoh/storeCetakContoh";
import { getPeriodeContoh } from "@/lib/eklaim/dataContoh/storePeriodeContoh";
import { layani } from "./layaniContoh";

export type * from "@/lib/schemas/eklaim/klaim";
export type { KonfigurasiEklaimDTO, SimpanKonfigurasiHasilDTO, SimpanKonfigurasiInput };

/** Asal data modul E-Klaim di browser. */
export const SUMBER_EKLAIM: "server" | "contoh" = process.env.NEXT_PUBLIC_EKLAIM_SUMBER === "contoh" ? "contoh" : "server";
const contoh = SUMBER_EKLAIM === "contoh";

const klaimPath = (id: string) => `/eklaim/klaim/${encodeURIComponent(id)}`;

/** Aksi ruang kerja yang dibangun bertahap (C-A06–C-A12, C-A17, C-A20, C-A23, C-A26). */
export type FiturRuangKerja = "kodingIdrg" | "groupingIdrg" | "inacbg" | "finalKlaim" | "sitb" | "cetak" | "catatan" | "berkas";

/** Fitur yang SUDAH punya backend di sumber `server` — bertambah tiap tahap (urutan EKLAIM-WS-CONTRACTS §5). */
const FITUR_SERVER: ReadonlySet<FiturRuangKerja> = new Set<FiturRuangKerja>([
  "kodingIdrg",
  "groupingIdrg",
  "inacbg",
  "finalKlaim",
  "sitb",
  "cetak",
  "catatan",
  "berkas",
]);

/** Label fitur untuk keterangan "menyusul" di tampilan. */
export const LABEL_FITUR: Record<FiturRuangKerja, string> = {
  kodingIdrg: "koding iDRG",
  groupingIdrg: "grouping & final iDRG",
  inacbg: "koding & grouping INA-CBG",
  finalKlaim: "final klaim",
  sitb: "validasi SITB",
  cetak: "cetak klaim",
  catatan: "catatan & komentar",
  berkas: "berkas klaim",
};

/** Sumber contoh = semua fitur disimulasikan; sumber server = hanya yang backend-nya sudah ada. */
export const fiturTersedia = (f: FiturRuangKerja): boolean => contoh || FITUR_SERVER.has(f);

/** Fitur ruang kerja yang backend-nya belum dibangun — ditolak terang-terangan, bukan diam-diam disimulasikan. */
function belumTersedia(fitur: string): Promise<never> {
  return Promise.reject(
    new ApiError(
      "NOT_IMPLEMENTED",
      `${fitur} lewat server E-Klaim belum tersedia (tahap berikutnya). Untuk mencoba alurnya, jalankan dengan NEXT_PUBLIC_EKLAIM_SUMBER=contoh.`,
      501,
    ),
  );
}

// ── Board (C-A01–C-A05, C-A13, C-A15, C-A16, C-A18) ─────────

/** C-A01 — kunjungan JKN ber-SEP yang belum diklaim + kesiapan. */
export async function listKandidat(q: KandidatQuery = {}, signal?: AbortSignal): Promise<KandidatDTO[]> {
  if (contoh) return layani(() => listKandidatContoh(q), signal);
  const { data } = await api.get<KandidatDTO[]>("/eklaim/kandidat", { query: { ...q }, signal });
  return data;
}

/** C-A02 — worklist klaim. */
export async function listKlaim(q: KlaimListQuery = {}, signal?: AbortSignal): Promise<KlaimListItemDTO[]> {
  if (contoh) return layani(() => listKlaimContoh(q), signal);
  const { data } = await api.get<KlaimListItemDTO[]>("/eklaim/klaim", { query: { ...q }, signal });
  return data;
}

/** C-A24 — ringkasan per bulan layanan (bulan berjalan + 6 bulan sebelumnya). */
export async function getPeriode(signal?: AbortSignal): Promise<PeriodeDTO> {
  if (contoh) return layani(() => getPeriodeContoh(), signal);
  const { data } = await api.get<PeriodeDTO>("/eklaim/periode", { signal });
  return data;
}

/** C-A04 — detail klaim. */
export async function getKlaim(id: string, signal?: AbortSignal): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => getKlaimContoh(id), signal, 320);
  const { data } = await api.get<KlaimDetailDTO>(klaimPath(id), { signal });
  return data;
}

/** C-A03 — buat klaim dari episode (new_claim → set_claim_data di server). */
export async function buatKlaim(kunjunganId: string): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => buatKlaimContoh(kunjunganId), undefined, 900);
  const { data } = await api.post<KlaimDetailDTO>("/eklaim/klaim", { kunjunganId });
  return data;
}

/** C-A05 — kirim ulang data klaim dari sumber EHIS terkini. */
export async function kirimUlangData(id: string, expectedVersion: number): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => kirimUlangDataContoh(id, expectedVersion), undefined, 700);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/data`, { expectedVersion });
  return data;
}

/** C-A16 — tarik data klaim dari E-Klaim (adopsi suntingan di aplikasi E-Klaim). */
export async function tarikDariEklaim(id: string): Promise<{ klaim: KlaimDetailDTO; berubah: boolean }> {
  if (contoh) return layani(() => tarikKlaimContoh(id), undefined, 600);
  const { data } = await api.post<{ klaim: KlaimDetailDTO; berubah: boolean }>(`${klaimPath(id)}/tarik`);
  return data;
}

/**
 * C-A13 — kirim individual ke pusat data Kemenkes & BPJS (send_claim_individual) lewat antrean kirim.
 * Server tidak terjangkau / E2029 → TIDAK melempar: `kirim.status = "antre"`, diulang otomatis (EG-33).
 */
export async function kirimKlaim(id: string, expectedVersion: number): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => kirimKlaimContoh(id, expectedVersion), undefined, 650);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/kirim`, { expectedVersion });
  return data;
}

// ── Antrean kirim (EG-33: C-A14, C-A25) ─────────────────────

const ANTREAN_KOSONG: AntreanKirimDTO = {
  jumlah: { menunggu: 0, diproses: 0, berhasil: 0, ditahan: 0, gagal: 0, dibatalkan: 0 },
  items: [],
  runnerAktif: true,
  sirkuitTerbuka: false,
};

/** C-A14 — kirim banyak klaim final: dimasukkan ke antrean, diproses server sesudah jawaban. */
export async function kirimKolektif(klaim: { id: string; version: number }[]): Promise<KirimKolektifHasilDTO> {
  if (contoh) {
    // Simulasi: tanpa antrean — dikirim langsung satu per satu.
    const hasil: KirimKolektifHasilDTO = { dimasukkan: 0, dilewati: [] };
    for (const k of klaim) {
      try {
        await layani(() => kirimKlaimContoh(k.id, k.version), undefined, 200);
        hasil.dimasukkan++;
      } catch (e) {
        hasil.dilewati.push({ klaimId: k.id, noSep: null, alasan: e instanceof Error ? e.message : "Gagal dikirim" });
      }
    }
    return hasil;
  }
  const { data } = await api.post<KirimKolektifHasilDTO>("/eklaim/kirim-kolektif", { klaimIds: klaim.map((k) => k.id) });
  return data;
}

/** C-A25 — konsol antrean kirim. Sumber contoh tidak punya antrean (kirim langsung). */
export async function getAntrean(signal?: AbortSignal): Promise<AntreanKirimDTO> {
  if (contoh) return layani(() => ANTREAN_KOSONG, signal, 120);
  const { data } = await api.get<AntreanKirimDTO>("/eklaim/antrean", { signal });
  return data;
}

/** C-A25 — proses entri jatuh tempo sekarang. */
export async function prosesAntrean(): Promise<AntreanKirimDTO> {
  if (contoh) return ANTREAN_KOSONG;
  const { data } = await api.post<{ antrean: AntreanKirimDTO }>("/eklaim/antrean/proses");
  return data.antrean;
}

/** C-A25 — kirim ulang entri ditahan/gagal sekarang. */
export async function ulangAntrean(id: string): Promise<AntreanKirimDTO> {
  if (contoh) return ANTREAN_KOSONG;
  const { data } = await api.post<AntreanKirimDTO>(`/eklaim/antrean/${encodeURIComponent(id)}/ulang`);
  return data;
}

/** C-A25 — hentikan entri menunggu/ditahan. */
export async function batalAntrean(id: string): Promise<AntreanKirimDTO> {
  if (contoh) return ANTREAN_KOSONG;
  const { data } = await api.post<AntreanKirimDTO>(`/eklaim/antrean/${encodeURIComponent(id)}/batal`);
  return data;
}

/** C-A15 — catat status verifikasi BPJS secara manual (riwayat tersimpan). */
export async function catatStatusBpjs(id: string, input: CatatStatusBpjsInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => catatStatusBpjsContoh(id, input), undefined, 450);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/status/manual`, input);
  return data;
}

/** C-A15 — segarkan status verifikasi BPJS lewat E-Klaim (`get_claim_status`, butuh cons-id di E-Klaim). */
export async function segarkanStatusBpjs(id: string, expectedVersion: number): Promise<KlaimDetailDTO> {
  if (contoh) return belumTersedia("Segarkan status BPJS");
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/status`, { expectedVersion });
  return data;
}

/** C-A18 — hapus klaim yang belum diproses; kunjungan kembali ke daftar belum diklaim. */
export async function hapusKlaim(id: string, input: HapusKlaimInput): Promise<void> {
  if (contoh) return layani(() => hapusKlaimContoh(id, input), undefined, 600);
  await api.del<{ id: string }>(klaimPath(id), { body: input });
}

// ── Ruang kerja (C-A06–C-A12, C-A19) ────────────────────────

/** C-A06 — simpan koding iDRG (`PUT /eklaim/klaim/:id/koding/idrg`). Urutan diagnosa = diagnosa utama dulu. */
export async function simpanKodingIdrg(id: string, input: SimpanKodingInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => simpanKodingIdrgContoh(id, input), undefined, 650);
  const { data } = await api.put<KlaimDetailDTO>(`${klaimPath(id)}/koding/idrg`, input);
  return data;
}

/** C-A07 — grouping iDRG / INA-CBG stage 1 / stage 2 (`POST /eklaim/klaim/:id/grouping`). */
export async function groupingKlaim(id: string, input: GroupingInput): Promise<KlaimDetailDTO> {
  if (contoh) {
    const kerja = input.sistem === "inacbg" ? groupingInacbgContoh : groupingIdrgContoh;
    return layani(() => kerja(id, input), undefined, input.stage === 1 ? 1400 : 800);
  }
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/grouping`, input);
  return data;
}

/** C-A08 — final iDRG (`POST /eklaim/klaim/:id/idrg/final`). */
export async function finalIdrg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => finalIdrgContoh(id, input), undefined, 700);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/idrg/final`, input);
  return data;
}

/** C-A08 — buka kunci iDRG (`POST /eklaim/klaim/:id/idrg/reedit`). */
export async function reeditIdrg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => reeditIdrgContoh(id, input), undefined, 600);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/idrg/reedit`, input);
  return data;
}

/** C-A09 — import koding iDRG final ke INA-CBG (`POST /eklaim/klaim/:id/inacbg/import`). */
export async function importInacbg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => importInacbgContoh(id, input), undefined, 900);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/inacbg/import`, input);
  return data;
}

/** C-A10 — simpan koding INA-CBG (`PUT /eklaim/klaim/:id/koding/inacbg`). */
export async function simpanKodingInacbg(id: string, input: SimpanKodingInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => simpanKodingInacbgContoh(id, input), undefined, 650);
  const { data } = await api.put<KlaimDetailDTO>(`${klaimPath(id)}/koding/inacbg`, input);
  return data;
}

/** C-A11 — final INA-CBG (`POST /eklaim/klaim/:id/inacbg/final`). */
export async function finalInacbg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => finalInacbgContoh(id, input), undefined, 700);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/inacbg/final`, input);
  return data;
}

/** C-A11 — buka kunci INA-CBG (`POST /eklaim/klaim/:id/inacbg/reedit`). */
export async function reeditInacbg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => reeditInacbgContoh(id, input), undefined, 600);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/inacbg/reedit`, input);
  return data;
}

/** C-A12 — final klaim oleh verifikator (`POST /eklaim/klaim/:id/final`); gerbang kepatuhan dicek server. */
export async function finalKlaim(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => finalKlaimContoh(id, input), undefined, 800);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/final`, input);
  return data;
}

/** C-A12 — buka final klaim sebelum terkirim (`POST /eklaim/klaim/:id/reedit`). */
export async function reeditKlaim(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => reeditKlaimContoh(id, input), undefined, 600);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/reedit`, input);
  return data;
}

/** C-A20 — validasi No. Register SITB (`POST /eklaim/klaim/:id/sitb`); hanya klaim ber-diagnosa TB, sebelum final. */
export async function validasiSitb(id: string, input: ValidasiSitbInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => validasiSitbContoh(id, input), undefined, 900);
  const { data } = await api.post<KlaimDetailDTO>(`${klaimPath(id)}/sitb`, input);
  return data;
}

/** C-A20 — batal validasi SITB (`DELETE /eklaim/klaim/:id/sitb`), mis. salah nomor; hanya sebelum final. */
export async function batalSitb(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  if (contoh) return layani(() => batalSitbContoh(id, input), undefined, 500);
  const { data } = await api.del<KlaimDetailDTO>(`${klaimPath(id)}/sitb`, { body: input });
  return data;
}

/** C-A17 — PDF klaim dari E-Klaim (`GET /eklaim/klaim/:id/cetak`, claim_print); hanya klaim final, tidak disimpan di EHIS. */
export async function unduhPdfKlaim(id: string, signal?: AbortSignal): Promise<BerkasUnduhan> {
  if (contoh) return layani(() => cetakKlaimContoh(id), signal, 700);
  return api.berkas(`${klaimPath(id)}/cetak`, { signal });
}

/** C-A19 — cari kode (iDRG: ICD-10-IM / ICD-9-CM-IM · INA-CBG: ICD-10 / ICD-9-CM 2010); cache 24 jam di server. */
export async function cariReferensiKode(q: ReferensiQuery, signal?: AbortSignal): Promise<ReferensiKodeDTO[]> {
  if (contoh) return layani(() => cariReferensiKodeContoh(q), signal, 180);
  const { data } = await api.get<ReferensiKodeDTO[]>(`/eklaim/referensi/${q.sistem}/${q.jenis}`, { query: { q: q.q }, signal });
  return data;
}

// ── Mode data contoh ────────────────────────────────────────

/** Khusus mode data contoh: kembalikan simulasi ke keadaan awal. */
export function aturUlangDataContoh(): Promise<void> {
  return layani(
    () => {
      aturUlangContoh();
      aturUlangCatatanContoh();
    },
    undefined,
    200,
  );
}

// ── Koneksi & konfigurasi (C-A21, C-A22) ────────────────────

/** C-A21 — status konektor. */
export async function getKoneksi(signal?: AbortSignal): Promise<KoneksiDTO> {
  if (contoh) return layani(() => getKoneksiContoh(), signal, 120);
  const { data } = await api.get<KoneksiDTO>("/eklaim/koneksi", { signal });
  return data;
}

/** C-A21 — uji panggilan baca ke E-Klaim (sekaligus menutup sirkuit yang terbuka). */
export async function ujiKoneksi(): Promise<KoneksiDTO> {
  if (contoh) return layani(() => getKoneksiContoh(), undefined, 400);
  const { data } = await api.post<KoneksiDTO>("/eklaim/koneksi/uji");
  return data;
}

/** C-A22 — konfigurasi konektor (kunci tidak pernah dikembalikan). */
export async function getKonfigurasi(signal?: AbortSignal): Promise<KonfigurasiEklaimDTO> {
  const { data } = await api.get<KonfigurasiEklaimDTO>("/eklaim/konfigurasi", { signal });
  return data;
}

/**
 * C-A22 — simpan URL / kunci (tulis-saja) / kode tarif / bulan wajib RME. Kirim `versi` dari GET terakhir (409 =
 * admin lain sudah mengubah). `ditandaiBasi` = klaim yang perlu kirim ulang data karena kode tarif berganti.
 */
export async function simpanKonfigurasi(input: SimpanKonfigurasiInput): Promise<SimpanKonfigurasiHasilDTO> {
  const { data } = await api.patch<SimpanKonfigurasiHasilDTO>("/eklaim/konfigurasi", input);
  return data;
}
