import type { AreaRawat } from "./areaRawat";

export interface HalamanArea {
  href: string;
  label: string;
}

export const HALAMAN_AREA: Record<AreaRawat, HalamanArea> = {
  IGD: { href: "/ehis-care/igd", label: "IGD" },
  RawatJalan: { href: "/ehis-care/rawat-jalan", label: "Rawat Jalan" },
  RawatInap: { href: "/ehis-care/rawat-inap", label: "Rawat Inap" },
  Intensif: { href: "/ehis-care/intensif", label: "Perawatan Intensif" },
};

export type HalamanInap = Extract<AreaRawat, "RawatInap" | "Intensif">;

interface KunjunganInap {
  id: string;
  unit: string;
  areaRawat: AreaRawat;
}

export const alamatRekam = (area: AreaRawat, kunjunganId: string): string => `${HALAMAN_AREA[area].href}/${encodeURIComponent(kunjunganId)}`;

export const alamatKeluarIntensif = (kunjunganId: string): string => `${alamatRekam("Intensif", kunjunganId)}?menu=keluar-intensif`;

function areaRekam({ unit, areaRawat }: KunjunganInap, bolehIntensif: boolean): AreaRawat {
  if (areaRawat === "Intensif" && bolehIntensif) return "Intensif";
  return unit === "IGD" && areaRawat === "IGD" ? "IGD" : "RawatInap";
}

export function pindahHalaman(kunjungan: KunjunganInap, dibukaDi: HalamanInap, bolehIntensif: boolean): string | null {
  const area = areaRekam(kunjungan, bolehIntensif);
  return area === dibukaDi ? null : alamatRekam(area, kunjungan.id);
}
