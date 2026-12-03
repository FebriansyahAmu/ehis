// Klien API modul E-Klaim (browser). Signatur = endpoint BFF /api/v1/eklaim/* (EKLAIM-WS-CONTRACTS §5):
//   C-A01 listKandidat · C-A02 listKlaim · C-A03 buatKlaim · C-A04 getKlaim · C-A05 kirimUlangData ·
//   C-A06 simpanKodingIdrg · C-A07 groupingKlaim · C-A08 finalIdrg/reeditIdrg · C-A09 importInacbg ·
//   C-A10 simpanKodingInacbg · C-A11 finalInacbg/reeditInacbg · C-A13 kirimKlaim ·
//   C-A15 catatStatusBpjs (manual) · C-A16 tarikDariEklaim · C-A18 hapusKlaim · C-A19 cariReferensiKode ·
//   C-A21 getKoneksi.
//
// SEMENTARA dilayani data contoh di memori (src/lib/eklaim/dataContoh) karena backend belum ada. Saat route
// BFF tersedia, isi tiap fungsi diganti `api.get/post(...)` — signatur & DTO tetap, komponen tidak berubah.
// Browser TIDAK pernah memanggil server E-Klaim langsung (EKL-R2).

import type {
  CatatStatusBpjsInput,
  GroupingInput,
  HapusKlaimInput,
  KandidatDTO,
  KandidatQuery,
  KlaimDetailDTO,
  KlaimListItemDTO,
  KlaimListQuery,
  KoneksiDTO,
  ReferensiKodeDTO,
  ReferensiQuery,
  SimpanKodingInput,
  VersiInput,
} from "@/lib/schemas/eklaim/klaim";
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
import { layani } from "./layaniContoh";

export type * from "@/lib/schemas/eklaim/klaim";

/** C-A01 — kunjungan JKN ber-SEP yang belum diklaim + kesiapan. */
export function listKandidat(q: KandidatQuery = {}, signal?: AbortSignal): Promise<KandidatDTO[]> {
  return layani(() => listKandidatContoh(q), signal);
}

/** C-A02 — worklist klaim. */
export function listKlaim(q: KlaimListQuery = {}, signal?: AbortSignal): Promise<KlaimListItemDTO[]> {
  return layani(() => listKlaimContoh(q), signal);
}

/** C-A04 — detail klaim. */
export function getKlaim(id: string, signal?: AbortSignal): Promise<KlaimDetailDTO> {
  return layani(() => getKlaimContoh(id), signal, 320);
}

/** C-A03 — buat klaim dari episode (new_claim → set_claim_data di server). */
export function buatKlaim(kunjunganId: string): Promise<KlaimDetailDTO> {
  return layani(() => buatKlaimContoh(kunjunganId), undefined, 900);
}

/** C-A05 — kirim ulang data klaim dari sumber EHIS terkini. */
export function kirimUlangData(id: string, expectedVersion: number): Promise<KlaimDetailDTO> {
  return layani(() => kirimUlangDataContoh(id, expectedVersion), undefined, 700);
}

/** C-A16 — tarik data klaim dari E-Klaim (adopsi suntingan di aplikasi E-Klaim). */
export function tarikDariEklaim(id: string): Promise<{ klaim: KlaimDetailDTO; berubah: boolean }> {
  return layani(() => tarikKlaimContoh(id), undefined, 600);
}

/** C-A06 — simpan koding iDRG (`PUT /eklaim/klaim/:id/koding/idrg`). Urutan diagnosa = diagnosa utama dulu. */
export function simpanKodingIdrg(id: string, input: SimpanKodingInput): Promise<KlaimDetailDTO> {
  return layani(() => simpanKodingIdrgContoh(id, input), undefined, 650);
}

/** C-A07 — grouping iDRG / INA-CBG stage 1 / stage 2 (`POST /eklaim/klaim/:id/grouping`). */
export function groupingKlaim(id: string, input: GroupingInput): Promise<KlaimDetailDTO> {
  const kerja = input.sistem === "inacbg" ? groupingInacbgContoh : groupingIdrgContoh;
  return layani(() => kerja(id, input), undefined, input.stage === 1 ? 1400 : 800);
}

/** C-A08 — final iDRG (`POST /eklaim/klaim/:id/idrg/final`). */
export function finalIdrg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  return layani(() => finalIdrgContoh(id, input), undefined, 700);
}

/** C-A08 — buka kunci iDRG (`POST /eklaim/klaim/:id/idrg/reedit`). */
export function reeditIdrg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  return layani(() => reeditIdrgContoh(id, input), undefined, 600);
}

/** C-A09 — import koding iDRG final ke INA-CBG (`POST /eklaim/klaim/:id/inacbg/import`). */
export function importInacbg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  return layani(() => importInacbgContoh(id, input), undefined, 900);
}

/** C-A10 — simpan koding INA-CBG (`PUT /eklaim/klaim/:id/koding/inacbg`). */
export function simpanKodingInacbg(id: string, input: SimpanKodingInput): Promise<KlaimDetailDTO> {
  return layani(() => simpanKodingInacbgContoh(id, input), undefined, 650);
}

/** C-A11 — final INA-CBG (`POST /eklaim/klaim/:id/inacbg/final`). */
export function finalInacbg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  return layani(() => finalInacbgContoh(id, input), undefined, 700);
}

/** C-A11 — buka kunci INA-CBG (`POST /eklaim/klaim/:id/inacbg/reedit`). */
export function reeditInacbg(id: string, input: VersiInput): Promise<KlaimDetailDTO> {
  return layani(() => reeditInacbgContoh(id, input), undefined, 600);
}

/** C-A19 — cari kode ICD-10-IM / ICD-9-CM-IM (`GET /eklaim/referensi/:sistem/:jenis?q=`). */
export function cariReferensiKode(q: ReferensiQuery, signal?: AbortSignal): Promise<ReferensiKodeDTO[]> {
  return layani(() => cariReferensiKodeContoh(q), signal, 180);
}

/** C-A13 — kirim individual ke pusat data Kemenkes & BPJS (send_claim_individual lewat antrean). */
export function kirimKlaim(id: string, expectedVersion: number): Promise<KlaimDetailDTO> {
  return layani(() => kirimKlaimContoh(id, expectedVersion), undefined, 650);
}

/** C-A15 — catat status verifikasi BPJS secara manual (riwayat tersimpan). */
export function catatStatusBpjs(id: string, input: CatatStatusBpjsInput): Promise<KlaimDetailDTO> {
  return layani(() => catatStatusBpjsContoh(id, input), undefined, 450);
}

/** C-A18 — hapus klaim yang belum diproses; kunjungan kembali ke daftar belum diklaim. */
export function hapusKlaim(id: string, input: HapusKlaimInput): Promise<void> {
  return layani(() => hapusKlaimContoh(id, input), undefined, 600);
}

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

/** C-A21 — status konektor. */
export function getKoneksi(signal?: AbortSignal): Promise<KoneksiDTO> {
  return layani(() => getKoneksiContoh(), signal, 120);
}
