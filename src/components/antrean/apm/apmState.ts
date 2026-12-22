// Alur anjungan: layar yang dilewati, isian yang bertahan saat mundur, dan reducer-nya.

import type { PasienAnjungan, Rencana } from "@/lib/antrean/apm/rencana";
import type { AntreanRecord } from "@/lib/antrean/types";

export type NamaLayar = "beranda" | "cari" | "rujukan" | "tujuan" | "periksa" | "baru" | "booking" | "tiket";

/** Ketikan pasien, disimpan terpusat agar tidak hilang saat kembali ke langkah sebelumnya. */
export interface Isian {
  /** Angka No. RM, NIK, atau kartu BPJS. */
  kunci: string;
  lahir: string;
  kode: string;
}

export interface Tiket {
  rec: AntreanRecord;
  /** Nomor baru · check-in booking · nomor yang sudah dipunyai dan dilihat lagi. */
  asal: "ambil" | "checkin" | "ulang";
  /** Orang yang lebih dulu menunggu di loket yang sama (hanya selama menunggu loket). */
  diDepan?: number;
}

export interface ApmState {
  layar: NamaLayar;
  /** Layar yang sudah dilewati, terlama di depan. */
  riwayat: NamaLayar[];
  arah: "maju" | "mundur";
  isian: Isian;
  pasien: PasienAnjungan | null;
  rencana: Rencana | null;
  booking: AntreanRecord | null;
  tiket: Tiket | null;
}

export const AWAL: ApmState = {
  layar: "beranda", riwayat: [], arah: "mundur", isian: { kunci: "", lahir: "", kode: "" },
  pasien: null, rencana: null, booking: null, tiket: null,
};

export type Aksi =
  | { type: "isi"; isian: Partial<Isian> }
  | { type: "ubah"; rencana: Rencana }
  | { type: "ke"; layar: NamaLayar; arah?: "mundur"; ubah?: Partial<Pick<ApmState, "pasien" | "rencana" | "booking" | "tiket">> }
  | { type: "mundur" }
  | { type: "ulang" };

export function reducer(s: ApmState, a: Aksi): ApmState {
  switch (a.type) {
    case "ulang":
      return AWAL;
    case "isi":
      return { ...s, isian: { ...s.isian, ...a.isian } };
    case "ubah":
      return { ...s, rencana: a.rencana };
    case "ke": {
      // Layar yang pernah dilewati dibuka lagi di tempatnya semula, supaya Kembali tidak berputar-putar.
      const i = s.riwayat.indexOf(a.layar);
      const riwayat = i < 0 ? [...s.riwayat, s.layar] : s.riwayat.slice(0, i);
      return { ...s, ...a.ubah, layar: a.layar, riwayat, arah: a.arah ?? "maju" };
    }
    case "mundur": {
      const layar = s.riwayat.at(-1) ?? "beranda";
      return layar === "beranda" ? AWAL : { ...s, layar, riwayat: s.riwayat.slice(0, -1), arah: "mundur" };
    }
  }
}

// ── Penunjuk langkah ───────────────────────────────────────

export interface Langkah {
  label: string;
  layar: NamaLayar[];
}

const PASIEN: Langkah = { label: "Data pasien", layar: ["cari"] };
const TUJUAN: Langkah = { label: "Poliklinik", layar: ["rujukan", "tujuan"] };
const PERIKSA: Langkah = { label: "Periksa", layar: ["periksa"] };
const KODE: Langkah = { label: "Kode booking", layar: ["booking"] };

/** Kosong = layar tunggal, tidak perlu penunjuk langkah. */
export function langkahLayar(s: ApmState): Langkah[] {
  const lewat = (l: NamaLayar) => s.layar === l || s.riwayat.includes(l);
  if (s.layar === "beranda" || s.layar === "baru" || s.layar === "tiket") return [];
  if (lewat("booking")) return [KODE, PERIKSA];
  return s.booking && s.layar === "periksa" ? [PASIEN, PERIKSA] : [PASIEN, TUJUAN, PERIKSA];
}
