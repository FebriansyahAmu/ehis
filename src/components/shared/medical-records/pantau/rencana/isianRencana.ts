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
  jeda: berlaku?.jedaMenit ? String(berlaku.jedaMenit) : JEDA_RUANGAN,
  map: isianRentang(berlaku?.sasaran.map),
  rass: isianRentang(berlaku?.sasaran.rass),
  spo2: isianRentang(berlaku?.sasaran.spo2),
  catatan: berlaku?.catatan ?? "",
});

const rentangDari = ({ min, maks }: IsianRentang): RentangSasaran | null => {
  const bawah = keAngka(min);
  return bawah === null ? null : { min: bawah, maks: keAngka(maks) };
};

const tanpaBawah = ({ min, maks }: IsianRentang): boolean => keAngka(min) === null && keAngka(maks) !== null;

export function periksaIsianRencana(
  isian: IsianRencana, konteks: { beroksigen: boolean; adaRencana: boolean },
): { galat: GalatIsian; isi: Omit<TetapkanRencanaInput, "aksi" | "menggantikan"> } {
  const diisi = UKURAN_SASARAN.filter((ukuran) => ukuran !== "spo2" || !konteks.beroksigen);
  const sasaran: Sasaran = { ...TANPA_SASARAN, ...Object.fromEntries(diisi.map((ukuran) => [ukuran, rentangDari(isian[ukuran])])) };
  const jedaMenit: JedaRencana | null = JEDA_RENCANA.find((menit) => String(menit) === isian.jeda) ?? null;
  const setengah = diisi.filter((ukuran) => tanpaBawah(isian[ukuran])).map((ukuran) => [ukuran, "Isi batas bawahnya juga"]);
  const galat = setengah.length > 0 ? Object.fromEntries(setengah) : periksaRencana({ jedaMenit, sasaran }, konteks);
  return { galat, isi: { jedaMenit, sasaran, catatan: isian.catatan.trim() } };
}
