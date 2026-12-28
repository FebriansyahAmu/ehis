import { kategoriGolongan } from "@/lib/obat/golongan";

export const LABEL_TANDA = {
  ham: "HAM",
  narkotika: "Narkotika",
  psikotropika: "Psikotropika",
  lasa: "LASA",
  suhuDingin: "Suhu dingin",
  luarFormularium: "Non-formularium",
  implan: "Implan",
  steril: "Steril",
} as const;

export type TandaBaris = keyof typeof LABEL_TANDA;

const pilih = (berlaku: Partial<Record<TandaBaris, boolean>>): TandaBaris[] =>
  (Object.keys(LABEL_TANDA) as TandaBaris[]).filter((tanda) => berlaku[tanda]);

export interface SifatObat {
  isHAM: boolean;
  isLASA: boolean;
  isColdChain: boolean;
  isFormularium: boolean;
  golongan: string | null;
}

export function tandaObat({ isHAM, isLASA, isColdChain, isFormularium, golongan }: SifatObat): TandaBaris[] {
  const kategori = kategoriGolongan(golongan);
  return pilih({
    ham: isHAM,
    narkotika: kategori === "Narkotika",
    psikotropika: kategori === "Psikotropika",
    lasa: isLASA,
    suhuDingin: isColdChain,
    luarFormularium: !isFormularium,
  });
}

export const tandaBmhp = ({ isImplan, isSteril }: { isImplan: boolean; isSteril: boolean }): TandaBaris[] =>
  pilih({ implan: isImplan, steril: isSteril });
