export const PROFESI_VERIFIKATOR_OBAT = ["Perawat", "Bidan", "Apoteker", "Dokter", "Dokter Gigi", "Dokter Spesialis"] as const;

export const PROFESI_SAKSI = ["Dokter", "Dokter Spesialis", "Perawat", "Bidan"] as const;

export const PROFESI_FARMASI: readonly string[] = ["Apoteker", "Tenaga Teknis Kefarmasian"];

export const PROFESI_CEK_NARKOTIKA = [...PROFESI_FARMASI, ...PROFESI_VERIFIKATOR_OBAT.filter((p) => !PROFESI_FARMASI.includes(p))];

export const petugasFarmasi = (profesi: string | null | undefined): boolean => !!profesi && PROFESI_FARMASI.includes(profesi);
