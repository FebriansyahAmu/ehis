// Hasil pilih surat kontrol / SPRI (dinormalisasi dari jadwal kontrol / SPRI) → mengisi No. SKDP SEP.
// Dipakai PilihSkdp (form SEP bersama dialog Daftarkan kunjungan & Terbitkan SEP).

export interface SkdpPick {
  noReferensi: string | null; // No. Surat Kontrol (SKDP) / No. SPRI
  source: "kontrol" | "spri"; // "kontrol" (surat kontrol) → RS jadi perujuk (auto PPK Rujukan)
  dokterNama: string;
  kodeDokter?: string;        // kode DPJP BPJS (dari jadwal kontrol) → skdp.kodeDPJP
  tglLabel: string;
  info: string;
  diagAwalKode?: string | null;
  diagAwalNama?: string | null;
}
