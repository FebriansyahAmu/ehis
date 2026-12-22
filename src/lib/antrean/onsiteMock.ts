// ANT-ONSITE — Mock katalog poli + dokter + kuota untuk kiosk APM.
// Mock-first: kode poli mengikuti referensi HFIS/BPJS (lihat rujukanMock).
// Saat backend ready → swap ke `/ehis-master/jadwal-dokter` (single source jadwal)
// + referensi poli HFIS. UI kiosk tidak berubah.

// ── Poli ───────────────────────────────────────────────────

export interface PoliOnsite {
  /** kode poli BPJS/HFIS (mis. "INT", "JAN"). */
  kode: string;
  nama: string;
}

export const POLI_ONSITE: ReadonlyArray<PoliOnsite> = [
  { kode: "UMU", nama: "Poli Umum" },
  { kode: "INT", nama: "Penyakit Dalam" },
  { kode: "JAN", nama: "Jantung" },
  { kode: "PAR", nama: "Paru" },
  { kode: "BED", nama: "Bedah" },
  { kode: "SAR", nama: "Saraf" },
  { kode: "ANA", nama: "Anak" },
  { kode: "THT", nama: "THT-KL" },
  { kode: "MAT", nama: "Mata" },
  { kode: "ORT", nama: "Ortopedi" },
  { kode: "GIG", nama: "Gigi & Mulut" },
  { kode: "OBG", nama: "Obstetri & Ginekologi" },
];

export function getPoli(kode: string): PoliOnsite | undefined {
  return POLI_ONSITE.find((p) => p.kode === kode);
}
