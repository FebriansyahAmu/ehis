import { kelasKhusus, urutanTarifKhusus } from "@/lib/ruangan/jenisRuangan";

export interface KunjunganBertarif {
  unit: string;
  kelas: string | null;
  kelasHak: string | null;
  penjaminTipe: string;
}

export interface KunciTarif {
  penjaminKode: string;
  jenisRuangan: string;
}

export interface TarifRuangan extends KunciTarif {
  harga: number;
}

export type JenisLayanan = "tindakan" | "penunjang";

const UMUM = "UMUM";
const BPJS = "BPJS";
const PENJAMIN_BPJS: ReadonlySet<string> = new Set(["BPJS_Non_PBI", "BPJS_PBI"]);
const INAP = "RAWAT_INAP:";
const KELAS_DASAR = "Kelas_3";
const KRIS = `${INAP}KRIS`;

export const kodePenjaminTarif = (penjaminTipe: string): string => (PENJAMIN_BPJS.has(penjaminTipe) ? BPJS : UMUM);

export const kelasTagihan = (kelas: string | null, kelasHak: string | null): string | null =>
  kelasKhusus(kelas) ? kelas : (kelasHak ?? kelas);

function ruangInap(kelas: string | null, kelasHak: string | null): string[] {
  const tagihan = kelasTagihan(kelas, kelasHak) ?? KELAS_DASAR;
  if (tagihan === "Isolasi") return ["Isolasi", INAP + (kelasHak ?? KELAS_DASAR)];
  return kelasKhusus(tagihan) ? urutanTarifKhusus(tagihan) : [INAP + tagihan];
}

function ruangTarif({ unit, kelas, kelasHak }: KunjunganBertarif, jenis: JenisLayanan): string[] {
  if (unit === "RawatInap") return ruangInap(kelas, kelasHak);
  if (unit === "IGD") return ["IGD"];
  return jenis === "penunjang" ? ["RAWAT_JALAN", "IGD"] : ["RAWAT_JALAN"];
}

export function urutanTarif(kunjungan: KunjunganBertarif, jenis: JenisLayanan): KunciTarif[] {
  const ruang = ruangTarif(kunjungan, jenis);
  const milik = (penjaminKode: string) => (jenisRuangan: string): KunciTarif => ({ penjaminKode, jenisRuangan });
  const umum = ruang.map(milik(UMUM));
  if (kodePenjaminTarif(kunjungan.penjaminTipe) === UMUM) return umum;
  return [...ruang.flatMap((r) => (r.startsWith(INAP) ? [KRIS, r] : [r])).map(milik(BPJS)), ...umum];
}

export function tarifTerpakai<T extends TarifRuangan>(tarif: readonly T[], urutan: readonly KunciTarif[]): T | null {
  for (const { penjaminKode, jenisRuangan } of urutan) {
    const cocok = tarif.find((t) => t.penjaminKode === penjaminKode && t.jenisRuangan === jenisRuangan);
    if (cocok) return cocok;
  }
  return null;
}
