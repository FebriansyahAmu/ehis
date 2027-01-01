import { kelasRawat, ruangInap, ruangIntensif } from "@/lib/ruangan/jenisRuangan";

export const AREA_RAWAT = ["IGD", "RawatJalan", "RawatInap", "Intensif"] as const;
export type AreaRawat = (typeof AREA_RAWAT)[number];
export type UnitKunjungan = Exclude<AreaRawat, "Intensif">;

export const LABEL_AREA: Record<AreaRawat, string> = {
  IGD: "IGD",
  RawatJalan: "Rawat Jalan",
  RawatInap: "Rawat Inap",
  Intensif: "Intensif",
};

export function areaRawat(unit: UnitKunjungan, jenisRuangan: string | null | undefined): AreaRawat {
  if (unit === "RawatJalan") return unit;
  if (ruangIntensif(jenisRuangan)) return "Intensif";
  return ruangInap(jenisRuangan) ? "RawatInap" : unit;
}

export function areaKelas(unit: UnitKunjungan, kelas: string | null): AreaRawat {
  if (ruangIntensif(kelas)) return "Intensif";
  return kelasRawat(kelas) ? "RawatInap" : unit;
}

export const AREA_INAP: readonly AreaRawat[] = ["RawatInap", "Intensif"];

interface TempatKunjungan {
  unit: string;
  areaRawat: AreaRawat;
}

export const belumDiadmisi = ({ unit, areaRawat: area }: TempatKunjungan): boolean =>
  unit === "IGD" && AREA_INAP.includes(area);

export const dirawatInap = (kunjungan: TempatKunjungan): boolean => kunjungan.unit === "RawatInap" || belumDiadmisi(kunjungan);
