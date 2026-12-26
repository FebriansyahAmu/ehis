const MENIT_SEHARI = 1440;
const SEHARI_MS = MENIT_SEHARI * 60_000;
const SEGERA_MS = SEHARI_MS;

export const KELOMPOK_BERHENTI = ["Antibiotik", "Narkotika", "Psikotropika", "HighAlert"] as const;
export type KelompokBerhenti = (typeof KELOMPOK_BERHENTI)[number];

export const BERHENTI_BAWAAN: readonly KelompokBerhenti[] = ["Antibiotik", "Narkotika", "Psikotropika"];

export const LABEL_BERHENTI: Record<KelompokBerhenti, string> = {
  Antibiotik: "Antibiotik",
  Narkotika: "Narkotika",
  Psikotropika: "Psikotropika",
  HighAlert: "Obat High Alert",
};

export function berhentiOtomatis(
  obat: { kategori: string; isHAM: boolean; kelompok?: string }, kebijakan: readonly string[],
): boolean {
  return kebijakan.includes(obat.kategori)
    || (!!obat.kelompok && kebijakan.includes(obat.kelompok))
    || (obat.isHAM && kebijakan.includes("HighAlert"));
}

export function batasDurasi(dipesan: Date, durasiHari: number, diperpanjangSampai?: Date | null): Date | null {
  if (diperpanjangSampai) return diperpanjangSampai;
  return durasiHari > 0 ? new Date(dipesan.getTime() + durasiHari * SEHARI_MS) : null;
}

export function perpanjang(batas: Date | null, hari: number, kini: Date): Date {
  const mulai = batas && batas > kini ? batas : kini;
  return new Date(mulai.getTime() + hari * SEHARI_MS);
}

export type TahapDurasi = "berjalan" | "segera" | "lewat";

export function tahapDurasi(batas: string | null | undefined, kini: number): TahapDurasi {
  const sisa = batas ? Date.parse(batas) - kini : Infinity;
  if (sisa <= 0) return "lewat";
  return sisa <= SEGERA_MS ? "segera" : "berjalan";
}

export const hariKe = (umurMenit: number): number => Math.max(Math.floor(umurMenit / MENIT_SEHARI), 0) + 1;

export function kodeGanda(daftar: readonly { kodeObat: string }[]): Set<string> {
  const pernah = new Set<string>();
  const ganda = new Set<string>();
  for (const { kodeObat } of daftar) {
    if (!kodeObat) continue;
    if (pernah.has(kodeObat)) ganda.add(kodeObat);
    pernah.add(kodeObat);
  }
  return ganda;
}
