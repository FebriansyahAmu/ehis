import { barisAwal, galatIsianBatch, toBatch, type BarisBatch } from "@/components/farmasi/batch/barisBatch";
import { isNarPsi, type FarmasiOrder, type FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { JenisPenerima } from "@/lib/resep/penerima";
import type { FarmasiDispensingBody } from "@/lib/schemas/resep/resep";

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

export interface IsianPenerima {
  jenis: JenisPenerima | null;
  pegawaiId: string;
  nama: string;
  hubungan: string;
}

export interface IsianSerah {
  cek: Record<string, CekObat>;
  batch: Record<string, BarisBatch[]>;
  penerima: IsianPenerima;
  edukasi: boolean[];
  cekGanda: boolean;
}

export const DRAF_SERAH = jenisDraf<IsianBerdasar<IsianSerah>>("serah-obat", "Penyiapan dan penyerahan obat");

export const bisaDiserahkan = ({ status }: FarmasiOrder): boolean => status === "Ditelaah" || status === "Siap Diserahkan";

export const perluKeluar = ({ jumlah, sudahDiganti }: FarmasiOrderItem): number => Math.max(jumlah - sudahDiganti, 0);

export const serahKosong = ({ items, jenisPenerima }: FarmasiOrder): IsianSerah => ({
  cek: Object.fromEntries(items.map((i) => [i.id, { label: false, lasa: false, limaBenar: false }])),
  batch: Object.fromEntries(items.filter(isNarPsi).map((i) => [i.id, barisAwal(i.saranBatch, perluKeluar(i))])),
  penerima: { jenis: jenisPenerima.length === 1 ? jenisPenerima[0] : null, pegawaiId: "", nama: "", hubungan: "" },
  edukasi: EDUKASI_ITEMS.map(() => false),
  cekGanda: false,
});

export const obatSiap = ({ isLASA }: FarmasiOrderItem, { label, lasa, limaBenar }: CekObat): boolean =>
  label && limaBenar && (!isLASA || lasa);

export const galatBatchObat = (item: FarmasiOrderItem, { batch }: IsianSerah, hariIni: string): string | null =>
  isNarPsi(item) ? galatIsianBatch(batch[item.id] ?? [], perluKeluar(item), hariIni) : null;

export type MedanPenerima = "jenis" | "pegawaiId" | "nama" | "hubungan";

export function galatPenerima({ jenis, pegawaiId, nama, hubungan }: IsianPenerima): { medan: MedanPenerima; pesan: string } | null {
  if (!jenis) return { medan: "jenis", pesan: "Pilih siapa yang menerima obat" };
  if (jenis === "Petugas" && !pegawaiId) return { medan: "pegawaiId", pesan: "Pilih petugas yang menerima obat" };
  if (jenis === "Keluarga" && nama.trim().length < 3) return { medan: "nama", pesan: "Isi nama penerimanya" };
  if (jenis === "Keluarga" && hubungan.trim().length < 2) return { medan: "hubungan", pesan: "Isi hubungannya dengan pasien" };
  return null;
}

export function tulisPenerima({ jenis, nama, hubungan }: IsianPenerima): string {
  if (jenis === "Keluarga") return `${nama.trim()} (${hubungan.trim()})`;
  return jenis === "Pasien" ? "pasien sendiri" : "petugas ruangan";
}

function toPenerima({ jenis, pegawaiId, nama, hubungan }: IsianPenerima): FarmasiDispensingBody["penerima"] {
  if (jenis === "Petugas") return { jenis, pegawaiId };
  if (jenis === "Keluarga") return { jenis, nama: nama.trim(), hubungan: hubungan.trim() };
  return { jenis: "Pasien" };
}

export function susunSerah({ items }: FarmasiOrder, isian: IsianSerah, buktiPendamping: string | undefined): FarmasiDispensingBody {
  const narPsi = items.filter(isNarPsi);
  const lasa = items.filter((i) => i.isLASA);
  return {
    itemIds: items.map((i) => i.id),
    edukasi: EDUKASI_ITEMS.filter((_, i) => isian.edukasi[i]),
    semuaLabelDicetak: items.every((i) => isian.cek[i.id].label),
    lasaKonfirmasi: lasa.length > 0 ? lasa.every((i) => isian.cek[i.id].lasa) : undefined,
    penerima: toPenerima(isian.penerima),
    batch: narPsi.flatMap((i) => toBatch(isian.batch[i.id] ?? []).map((b) => ({ ...b, itemId: i.id }))),
    buktiPendamping,
    narDoubleCheck: narPsi.length > 0 ? isian.cekGanda : undefined,
  };
}
