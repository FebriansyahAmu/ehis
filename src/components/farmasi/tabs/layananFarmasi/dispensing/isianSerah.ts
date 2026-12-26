import { barisAwal, galatIsianBatch, toBatch, type BarisBatch } from "@/components/farmasi/batch/barisBatch";
import { isNarPsi, type FarmasiOrder, type FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { JenisPenerima } from "@/lib/resep/penerima";
import type { BuktiPetugasDTO } from "@/lib/schemas/petugas/petugasPilihan";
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
  nama: string;
  hubungan: string;
}

export interface BuktiSerah {
  pendamping: BuktiPetugasDTO | null;
  penerima: BuktiPetugasDTO | null;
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
  penerima: { jenis: jenisPenerima.length === 1 ? jenisPenerima[0] : null, nama: "", hubungan: "" },
  edukasi: EDUKASI_ITEMS.map(() => false),
  cekGanda: false,
});

export const obatSiap = ({ isLASA }: FarmasiOrderItem, { label, lasa, limaBenar }: CekObat): boolean =>
  label && limaBenar && (!isLASA || lasa);

export const galatBatchObat = (item: FarmasiOrderItem, { batch }: IsianSerah, hariIni: string): string | null =>
  isNarPsi(item) ? galatIsianBatch(batch[item.id] ?? [], perluKeluar(item), hariIni) : null;

export type MedanPenerima = "jenis" | "petugas" | "nama" | "hubungan";

export function galatPenerima(
  { jenis, nama, hubungan }: IsianPenerima, bukti: BuktiPetugasDTO | null,
): { medan: MedanPenerima; pesan: string } | null {
  if (!jenis) return { medan: "jenis", pesan: "Pilih siapa yang menerima obat" };
  if (jenis === "Petugas" && !bukti) return { medan: "petugas", pesan: "Petugas yang menerima belum mengonfirmasi" };
  if (jenis === "Keluarga" && nama.trim().length < 3) return { medan: "nama", pesan: "Isi nama penerimanya" };
  if (jenis === "Keluarga" && hubungan.trim().length < 2) return { medan: "hubungan", pesan: "Isi hubungannya dengan pasien" };
  return null;
}

export function tulisPenerima({ jenis, nama, hubungan }: IsianPenerima, bukti: BuktiPetugasDTO | null): string {
  if (jenis === "Keluarga") return `${nama.trim()} (${hubungan.trim()})`;
  return jenis === "Pasien" ? "pasien sendiri" : (bukti?.nama ?? "petugas ruangan");
}

function toPenerima({ jenis, nama, hubungan }: IsianPenerima, bukti: BuktiPetugasDTO | null): FarmasiDispensingBody["penerima"] {
  if (jenis === "Petugas") return { jenis, bukti: bukti?.bukti ?? "" };
  if (jenis === "Keluarga") return { jenis, nama: nama.trim(), hubungan: hubungan.trim() };
  return { jenis: "Pasien" };
}

export function susunSerah({ items }: FarmasiOrder, isian: IsianSerah, bukti: BuktiSerah): FarmasiDispensingBody {
  const narPsi = items.filter(isNarPsi);
  const lasa = items.filter((i) => i.isLASA);
  return {
    itemIds: items.map((i) => i.id),
    edukasi: EDUKASI_ITEMS.filter((_, i) => isian.edukasi[i]),
    semuaLabelDicetak: items.every((i) => isian.cek[i.id].label),
    lasaKonfirmasi: lasa.length > 0 ? lasa.every((i) => isian.cek[i.id].lasa) : undefined,
    penerima: toPenerima(isian.penerima, bukti.penerima),
    batch: narPsi.flatMap((i) => toBatch(isian.batch[i.id] ?? []).map((b) => ({ ...b, itemId: i.id }))),
    buktiPendamping: bukti.pendamping?.bukti,
    narDoubleCheck: narPsi.length > 0 ? isian.cekGanda : undefined,
  };
}
