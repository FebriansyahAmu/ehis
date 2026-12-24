import type { KunjunganRecord } from "@/lib/data";

export interface BatasDaftar {
  mulaiBesok: boolean;
  alasanUnitTerkunci?: string;
}

export function batasDaftar(berjalan?: Pick<KunjunganRecord, "noKunjungan" | "fase">): BatasDaftar {
  if (!berjalan) return { mulaiBesok: false };
  if (berjalan.fase === "BelumCheckin") return { mulaiBesok: true };
  return {
    mulaiBesok: true,
    alasanUnitTerkunci: `Kunjungan ${berjalan.noKunjungan} masih berjalan. Yang bisa didaftarkan hanya rawat jalan untuk hari lain.`,
  };
}

export function ketDaftar(berjalan?: Pick<KunjunganRecord, "noKunjungan" | "fase">): string {
  if (!berjalan) return "IGD · rawat jalan · rawat inap";
  if (berjalan.fase === "BelumCheckin") {
    return `Booking ${berjalan.noKunjungan} hari ini belum check-in. Bisa daftar IGD, rawat inap, atau rawat jalan hari lain.`;
  }
  return `Kunjungan ${berjalan.noKunjungan} masih berjalan. Hanya bisa booking rawat jalan untuk hari lain.`;
}
