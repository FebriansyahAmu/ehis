import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { JEDA_RENCANA, type JedaRencana } from "@/lib/intensif/rencana/jeda";
import { periksaRencana } from "@/lib/intensif/rencana/periksa";
import { TANPA_SASARAN, UKURAN_SASARAN, type RentangSasaran, type Sasaran, type UkuranSasaran } from "@/lib/intensif/rencana/sasaran";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { RencanaPantauDTO, TetapkanRencanaInput } from "@/lib/schemas/intensif/rencanaPantau";
import { keAngka, keTeks } from "../../ttv/isianVital";

export const JEDA_RUANGAN = "ruangan";

export interface IsianRentang {
  min: string;
  maks: string;
}

export interface IsianRencana extends Record<UkuranSasaran, IsianRentang> {
  jeda: string;
  catatan: string;
}

export const DRAF_RENCANA = jenisDraf<IsianBerdasar<IsianRencana>>("rencana-pantau", "Rencana pantau");

const isianRentang = (rentang: RentangSasaran | null | undefined): IsianRentang => ({ min: keTeks(rentang?.min), maks: keTeks(rentang?.maks) });

export const isianRencanaDari = (berlaku: RencanaPantauDTO | null): IsianRencana => ({
  ...(Object.fromEntries(UKURAN_SASARAN.map((ukuran) => [ukuran, isianRentang(berlaku?.sasaran[ukuran])])) as Record<UkuranSasaran, IsianRentang>),
  jeda: berlaku?.jedaMenit ? String(berlaku.jedaMenit) : JEDA_RUANGAN,
  catatan: berlaku?.catatan ?? "",
});

const rentangDari = (isian: IsianRentang): RentangSasaran | null => {
  const rentang = { min: keAngka(isian.min), maks: keAngka(isian.maks) };
  return rentang.min === null && rentang.maks === null ? null : rentang;
};

export function periksaIsianRencana(
  isian: IsianRencana, konteks: { beroksigen: boolean; adaRencana: boolean },
): { galat: GalatIsian; isi: Omit<TetapkanRencanaInput, "aksi" | "menggantikan"> } {
  const diisi = UKURAN_SASARAN.filter((ukuran) => ukuran !== "spo2" || !konteks.beroksigen);
  const sasaran: Sasaran = { ...TANPA_SASARAN, ...Object.fromEntries(diisi.map((ukuran) => [ukuran, rentangDari(isian[ukuran])])) };
  const jedaMenit: JedaRencana | null = JEDA_RENCANA.find((menit) => String(menit) === isian.jeda) ?? null;
  return { galat: periksaRencana({ jedaMenit, sasaran }, konteks), isi: { jedaMenit, sasaran, catatan: isian.catatan.trim() } };
}
