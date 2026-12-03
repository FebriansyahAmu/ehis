// Tarif RS 18 kategori (`tarif_rs`, C-D03) — pengelompokan & perhitungan untuk tab Tarif RS dan ringkasan
// samping. Murni (tanpa React).
// • 18 kategori dirangkum ke 5 kelompok supaya komposisi terbaca sekilas (bilah tersegmen ≤ 6 bagian);
//   rincian 18 kategori tetap ada di tabel.
// • Warna kelompok = slot kategorikal 1–5 palet acuan dataviz, urutan tetap (lolos validator: CVD terburuk
//   ΔE 11,8 · normal ΔE 20,5). Kontras < 3:1 untuk oranye/aqua/kuning/magenta → label di dalam blok + tabel
//   (aturan relief). Teks tidak pernah memakai warna data; label di dalam blok putih, kecuali di kuning.
// • Bruto invoice = Σ 18 kategori + baris yang belum terpetakan (yang belum terpetakan memblokir kirim).

import type { KlaimDetailDTO, TarifRsBarisDTO, TarifRsKunci } from "@/lib/schemas/eklaim/klaim";

export interface KelompokTarif {
  kunci: string;
  label: string;
  /** Warna isi blok/bilah (hex palet). */
  warna: string;
  /** Label di dalam blok berwarna gelap (latar terang, mis. kuning). */
  teksGelap: boolean;
  isi: readonly TarifRsKunci[];
}

export const KELOMPOK_TARIF: readonly KelompokTarif[] = [
  { kunci: "jasa", label: "Jasa & tindakan", warna: "#257de0", teksGelap: false, isi: ["prosedur_non_bedah", "prosedur_bedah", "konsultasi", "tenaga_ahli", "keperawatan"] },
  { kunci: "penunjang", label: "Penunjang", warna: "#f47230", teksGelap: false, isi: ["penunjang", "radiologi", "laboratorium", "pelayanan_darah", "rehabilitasi"] },
  { kunci: "akomodasi", label: "Kamar & intensif", warna: "#00b894", teksGelap: false, isi: ["kamar", "rawat_intensif"] },
  { kunci: "obat", label: "Obat", warna: "#f2a600", teksGelap: true, isi: ["obat", "obat_kronis", "obat_kemoterapi"] },
  { kunci: "alkes", label: "Alkes, BMHP & sewa alat", warna: "#ee7fac", teksGelap: false, isi: ["alkes", "bmhp", "sewa_alat"] },
];

export interface KelompokHitung extends KelompokTarif {
  nilai: number;
  /** Porsi terhadap Σ 18 kategori (0–1). */
  porsi: number;
  baris: TarifRsBarisDTO[];
}

export interface RingkasanTarifRs {
  kelompok: KelompokHitung[];
  /** Σ 18 kategori = yang dikirim sebagai `tarif_rs`. */
  terpetakan: number;
  belumTerpetakan: number;
  bruto: number;
  /** Σ terpetakan + belum terpetakan = bruto invoice. */
  seimbang: boolean;
  invoiceFinal: boolean;
  /** Pengiriman diblokir: invoice belum Final atau ada baris belum terpetakan. */
  penghalang: string[];
}

export function hitungTarifRs(k: KlaimDetailDTO): RingkasanTarifRs {
  const { tarifRs } = k;
  const nilai = new Map(tarifRs.baris.map((b) => [b.kunci, b]));
  const terpetakan = tarifRs.baris.reduce((a, b) => a + b.nilai, 0);
  const belumTerpetakan = tarifRs.tidakTerpetakan.reduce((a, b) => a + b.nilai, 0);
  const kelompok = KELOMPOK_TARIF.map((g) => {
    const baris = g.isi.map((kunci) => nilai.get(kunci) ?? { kunci, nilai: 0, sumber: [] });
    const total = baris.reduce((a, b) => a + b.nilai, 0);
    return { ...g, baris, nilai: total, porsi: terpetakan > 0 ? total / terpetakan : 0 };
  });
  const penghalang: string[] = [];
  if (!tarifRs.invoiceFinal) penghalang.push("Invoice episode masih Draft — finalkan di Billing supaya tarif RS tidak berubah.");
  if (tarifRs.tidakTerpetakan.length > 0) penghalang.push(`${tarifRs.tidakTerpetakan.length} baris invoice belum terpetakan ke 18 kategori.`);
  return {
    kelompok,
    terpetakan,
    belumTerpetakan,
    bruto: tarifRs.totalBruto,
    seimbang: terpetakan + belumTerpetakan === tarifRs.totalBruto,
    invoiceFinal: tarifRs.invoiceFinal,
    penghalang,
  };
}

/** "46%" — di bawah 1% ditulis "<1%" supaya bagian kecil tidak tampak nol. */
export function persen(porsi: number): string {
  if (porsi <= 0) return "0%";
  if (porsi < 0.01) return "<1%";
  return `${Math.round(porsi * 100)}%`;
}

export interface SelisihTarif {
  nilai: number;
  surplus: boolean;
  /** Terhadap tarif RS (0–1). */
  porsi: number;
}

export function selisihTarif(tarif: number, tarifRs: number): SelisihTarif {
  const nilai = tarif - tarifRs;
  return { nilai, surplus: nilai >= 0, porsi: tarifRs > 0 ? Math.abs(nilai) / tarifRs : 0 };
}
