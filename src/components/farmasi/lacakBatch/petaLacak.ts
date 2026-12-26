import { unduhCsv } from "@/components/bpjs/shared/csv";
import type { AsalBarang, BatchDitemukanDTO, PenerimaBatchDTO } from "@/lib/api/farmasi/lacakBatch";
import { labelUnit } from "@/lib/kunjungan/labelUnit";
import { localYmd } from "@/lib/time/localTime";

export const LABEL_ASAL: Record<AsalBarang, string> = {
  Resep: "Resep",
  Ruangan: "Persediaan ruangan",
  BMHP: "Order BMHP",
};

export const kunciBatch = ({ jenis, itemId, batchNo }: BatchDitemukanDTO): string => `${jenis}:${itemId}:${batchNo}`;

export const tempatPasien = ({ unit, ruangan }: Pick<PenerimaBatchDTO, "unit" | "ruangan">): string =>
  [labelUnit(unit), ruangan].filter(Boolean).join(" · ");

export const sebutAsalBarang = ({ asal }: Pick<PenerimaBatchDTO, "asal">): string => asal.map((a) => LABEL_ASAL[a]).join(", ");

export function ringkasPenerima(penerima: readonly PenerimaBatchDTO[]) {
  const pasien = new Set<string>();
  const dilayani = new Set<string>();
  const tanpaTelepon = new Set<string>();
  for (const p of penerima) {
    pasien.add(p.noRM);
    if (p.dilayani) dilayani.add(p.noRM);
    if (!p.noHp) tanpaTelepon.add(p.noRM);
  }
  return { pasien: pasien.size, dilayani: dilayani.size, tanpaTelepon: tanpaTelepon.size, adaPerkiraan: penerima.some((p) => p.perkiraan) };
}

const JUDUL = [
  "Barang", "No. batch", "Kedaluwarsa", "Nama pasien", "No. RM", "Telepon", "Tempat", "Masih dilayani", "Jumlah", "Dikembalikan", "Satuan",
  "Pertama diterima", "Terakhir diterima", "Asal", "Catatan batch",
];

export function susunCsv(batch: BatchDitemukanDTO, penerima: readonly PenerimaBatchDTO[]): (string | number | null)[][] {
  const barang = [batch.nama, batch.keterangan].filter(Boolean).join(" ");
  return [JUDUL, ...penerima.map((p) => [
    barang, batch.batchNo, batch.kedaluwarsa, p.nama, p.noRM, p.noHp, tempatPasien(p), p.dilayani ? "Ya" : "Tidak", p.jumlah, p.kembali, batch.satuan,
    localYmd(p.pertama), localYmd(p.terakhir), sebutAsalBarang(p), p.perkiraan ? "Perkiraan dari urutan stok" : "Ditulis petugas",
  ])];
}

export function unduhPenerima(batch: BatchDitemukanDTO, penerima: readonly PenerimaBatchDTO[]): void {
  unduhCsv(susunCsv(batch, penerima), `pasien-batch-${batch.batchNo.replace(/[^\w-]+/g, "_")}-${localYmd(new Date())}.csv`);
}
