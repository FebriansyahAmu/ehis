// Klien API modul E-Klaim (browser). Signatur = endpoint BFF /api/v1/eklaim/* (EKLAIM-WS-CONTRACTS §5):
//   C-A01 listKandidat · C-A02 listKlaim · C-A03 buatKlaim · C-A04 getKlaim · C-A05 kirimUlangData ·
//   C-A13 kirimKlaim · C-A15 catatStatusBpjs (manual) · C-A16 tarikDariEklaim · C-A18 hapusKlaim ·
//   C-A21 getKoneksi.
//
// SEMENTARA dilayani data contoh di memori (src/lib/eklaim/dataContoh) karena backend belum ada. Saat route
// BFF tersedia, isi tiap fungsi diganti `api.get/post(...)` — signatur & DTO tetap, komponen tidak berubah.
// Browser TIDAK pernah memanggil server E-Klaim langsung (EKL-R2).

import type {
  CatatStatusBpjsInput,
  HapusKlaimInput,
  KandidatDTO,
  KandidatQuery,
  KlaimDetailDTO,
  KlaimListItemDTO,
  KlaimListQuery,
  KoneksiDTO,
} from "@/lib/schemas/eklaim/klaim";
import {
  aturUlangContoh,
  buatKlaimContoh,
  catatStatusBpjsContoh,
  getKlaimContoh,
  getKoneksiContoh,
  hapusKlaimContoh,
  kirimKlaimContoh,
  kirimUlangDataContoh,
  listKandidatContoh,
  listKlaimContoh,
  tarikKlaimContoh,
} from "@/lib/eklaim/dataContoh/storeContoh";

export type * from "@/lib/schemas/eklaim/klaim";

/** Tiru jeda jaringan + pembatalan, lalu kembalikan salinan (komponen tak boleh memutasi store). */
function layani<T>(kerja: () => T, signal?: AbortSignal, jedaMs = 260): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Dibatalkan", "AbortError"));
    const t = setTimeout(() => {
      try {
        resolve(structuredClone(kerja()));
      } catch (e) {
        reject(e);
      }
    }, jedaMs);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Dibatalkan", "AbortError"));
    });
  });
}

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
  return layani(() => aturUlangContoh(), undefined, 200);
}

/** C-A21 — status konektor. */
export function getKoneksi(signal?: AbortSignal): Promise<KoneksiDTO> {
  return layani(() => getKoneksiContoh(), signal, 120);
}
