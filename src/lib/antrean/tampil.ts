// Teks antrean untuk layar petugas dan Display. Nomor loket admisi (pasien baru dari anjungan) terbit
// sebelum nama, poli, dan dokternya diketahui, jadi ketiganya bisa kosong sampai loket melengkapinya.

import { getPoli } from "./onsiteMock";
import type { AntreanRecord } from "./types";

export const namaAntrean = (r: AntreanRecord) => r.pasien.nama || "Pasien baru";

export const poliAntrean = (r: AntreanRecord) => getPoli(r.kodepoli ?? "")?.nama ?? (r.poli || "Poli belum dipilih");

export const dokterAntrean = (r: AntreanRecord) => r.dokter || "Dokter dipilih di loket";

/** Poli dan dokter dalam satu baris. */
export const tujuanAntrean = (r: AntreanRecord) => (r.poli ? `${poliAntrean(r)}, ${dokterAntrean(r)}` : "Poli dan dokter dipilih di loket");
