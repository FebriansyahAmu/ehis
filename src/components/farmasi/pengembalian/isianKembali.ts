import type { IsianBerdasar } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import type { AlasanKembali, KondisiObat, ObatBisaKembaliDTO, PengembalianInput } from "@/lib/schemas/pengembalian/pengembalian";

export const LABEL_KONDISI: Record<KondisiObat, string> = {
  Baik: "Utuh dan baik",
  Rusak: "Rusak atau terbuka",
  Kadaluarsa: "Kedaluwarsa",
};

export const LABEL_ALASAN: Record<AlasanKembali, string> = {
  "Pasien Pulang": "Pasien pulang",
  "Ganti Terapi": "Obat dihentikan atau diganti",
  "Obat Berlebih": "Jumlahnya berlebih",
  "Reaksi Obat": "Reaksi obat",
  Lainnya: "Alasan lain, tulis di catatan",
};

export interface BarisKembali {
  jumlah: string;
  kondisi: KondisiObat;
  alasan: AlasanKembali | "";
}

export interface IsianKembali {
  baris: Record<string, BarisKembali>;
  catatan: string;
}

export const DRAF_KEMBALI = jenisDraf<IsianBerdasar<IsianKembali>>("pengembalian-obat", "Pengembalian obat");

export const KEMBALI_KOSONG: IsianKembali = { baris: {}, catatan: "" };

export const barisKembali = ({ maks }: ObatBisaKembaliDTO, alasan: BarisKembali["alasan"]): BarisKembali =>
  ({ jumlah: String(maks), kondisi: "Baik", alasan });

export const alasanTerakhir = ({ baris }: IsianKembali): BarisKembali["alasan"] =>
  Object.values(baris).findLast((b) => b.alasan)?.alasan ?? "";

export function pilihBaris(isian: IsianKembali, obat: ObatBisaKembaliDTO, dipilih: boolean): IsianKembali {
  const baris = { ...isian.baris };
  if (dipilih) baris[obat.resepItemId] = barisKembali(obat, alasanTerakhir(isian));
  else delete baris[obat.resepItemId];
  return { ...isian, baris };
}

export type MedanKembali = "jumlah" | "alasan" | "catatan";

export interface GalatKembali {
  obatId: string;
  medan: MedanKembali;
  pesan: string;
}

export function galatKembali({ baris, catatan }: IsianKembali, obat: readonly ObatBisaKembaliDTO[]): GalatKembali[] {
  return obat.flatMap(({ resepItemId: obatId, maks, satuan }): GalatKembali[] => {
    const isi = baris[obatId];
    if (!isi) return [];
    const jumlah = Number(isi.jumlah);
    return [
      ...(jumlah < 1 || jumlah > maks ? [{ obatId, medan: "jumlah" as const, pesan: `Isi 1 sampai ${maks} ${satuan}` }] : []),
      ...(isi.alasan ? [] : [{ obatId, medan: "alasan" as const, pesan: "Pilih alasannya" }]),
      ...(isi.alasan === "Lainnya" && !catatan.trim() ? [{ obatId, medan: "catatan" as const, pesan: "Tulis alasannya di catatan" }] : []),
    ];
  });
}

export const susunKembali = ({ baris, catatan }: IsianKembali, obat: readonly ObatBisaKembaliDTO[]): PengembalianInput => ({
  catatan: catatan.trim(),
  items: obat.flatMap(({ resepItemId }) => {
    const isi = baris[resepItemId];
    return isi?.alasan ? [{ resepItemId, jumlah: Number(isi.jumlah), kondisi: isi.kondisi, alasan: isi.alasan }] : [];
  }),
});
