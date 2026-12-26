import type { FarmasiOrder, FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";

export const EDUKASI_ITEMS = [
  "Cara penggunaan dan aturan pakai telah dijelaskan",
  "Efek samping umum telah disampaikan",
  "Cara penyimpanan obat telah diinformasikan",
  "Pasien / keluarga memahami instruksi",
] as const;

export interface CekObat {
  label: boolean;
  lasa: boolean;
  limaBenar: boolean;
}

export interface IsianSerah {
  cek: Record<string, CekObat>;
  edukasi: boolean[];
  petugas2Id: string;
  cekGanda: boolean;
}

export const DRAF_SERAH = jenisDraf<IsianBerdasar<IsianSerah>>("serah-obat", "Penyiapan dan penyerahan obat");

export const bisaDiserahkan = ({ status }: FarmasiOrder): boolean => status === "Ditelaah" || status === "Siap Diserahkan";

export const serahKosong = ({ items }: FarmasiOrder): IsianSerah => ({
  cek: Object.fromEntries(items.map((i) => [i.id, { label: !!i.labelDicetak, lasa: false, limaBenar: false }])),
  edukasi: EDUKASI_ITEMS.map(() => false),
  petugas2Id: "",
  cekGanda: false,
});

export const obatSiap = ({ isLASA }: FarmasiOrderItem, { label, lasa, limaBenar }: CekObat): boolean =>
  label && limaBenar && (!isLASA || lasa);
