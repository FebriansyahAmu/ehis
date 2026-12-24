import type { LayananLoket, StatusAntrean } from "@/lib/schemas/antrean/nilai";

export const SIAP_DIPANGGIL: Record<LayananLoket, StatusAntrean> = {
  Admisi: "MenungguAdmisi",
  Farmasi: "DilayaniFarmasi",
};

export const MENUNGGU_FARMASI: readonly StatusAntrean[] = ["MenungguFarmasi", "DilayaniFarmasi"];

export const SEDANG_DILAYANI: Record<LayananLoket, readonly StatusAntrean[]> = {
  Admisi: ["DipanggilAdmisi", "DilayaniAdmisi"],
  Farmasi: ["DipanggilFarmasi"],
};
