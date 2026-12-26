import { lewatKedaluwarsa } from "@/lib/inventory/bagiBatch";
import { SUMBER_OBAT } from "@/lib/mar/sumberObat";
import type { MarEntryDTO, MarEntryInput, TempatObatDTO } from "@/lib/schemas/mar/mar";
import { tanggalKalender } from "@/lib/time/localTime";

export const TIDAK_TERDAFTAR = "tidak-terdaftar";
export const BATCH_LAIN = "batch-lain";
export const TIDAK_TERBACA = "tidak-terbaca";

export interface IsianTempat {
  tempat: string | null;
  batch: string | null;
  batchLain: string;
  kedaluwarsaLain: string;
}

export interface PilihanTempat {
  daftar: readonly TempatObatDTO[];
  terpilih: TempatObatDTO | null;
  nilai: string | null;
  batch: string | null;
}

export interface GalatTempat {
  tempat: string | null;
  batchLain: string | null;
}

export function tempatAwal(entri: MarEntryDTO | undefined): IsianTempat {
  const kosong = { tempat: null, batch: null, batchLain: "", kedaluwarsaLain: "" };
  if (!entri?.sumberObat) return kosong;
  if (!entri.tempat) return { ...kosong, tempat: entri.jumlah ? TIDAK_TERDAFTAR : null };
  return { ...kosong, tempat: entri.tempat.id, batch: entri.batch?.batchNo ?? TIDAK_TERBACA };
}

function tempatTercatat({ tempat, sumberObat }: Pick<MarEntryDTO, "tempat" | "sumberObat">): TempatObatDTO[] {
  const sumber = SUMBER_OBAT.find((s) => s === sumberObat);
  return tempat && sumber ? [{ ...tempat, sumber, jumlah: 0, batch: [] }] : [];
}

export function pilihanTempat(
  isian: IsianTempat, semua: readonly TempatObatDTO[],
  { sumber, terakhir, dijaga, entri }: { sumber: string | null; terakhir?: string; dijaga: boolean; entri?: MarEntryDTO },
): PilihanTempat {
  const dulu = entri ? tempatTercatat(entri).filter(({ id }) => !semua.some((t) => t.id === id)) : [];
  const daftar = [...semua, ...dulu].filter((t) => t.sumber === sumber);
  const ada = (id: string | null | undefined) => daftar.find((t) => t.id === id) ?? null;
  const bawaan = daftar.length === 1 ? daftar[0] : ada(terakhir);
  const terpilih = isian.tempat === TIDAK_TERDAFTAR ? null : ada(isian.tempat) ?? bawaan;
  const satuBatch = !dijaga && terpilih?.batch.length === 1 ? terpilih.batch[0].batchNo : null;
  return {
    daftar,
    terpilih,
    nilai: isian.tempat === TIDAK_TERDAFTAR ? TIDAK_TERDAFTAR : terpilih?.id ?? null,
    batch: isian.batch ?? satuBatch,
  };
}

export function toTempat({ terpilih, batch }: PilihanTempat, { batchLain, kedaluwarsaLain }: IsianTempat, asal?: MarEntryDTO["batch"]): Pick<MarEntryInput, "tempatId" | "batch"> {
  if (!terpilih) return {};
  if (batch === BATCH_LAIN) {
    const batchNo = batchLain.trim();
    return { tempatId: terpilih.id, batch: batchNo ? { batchNo, kedaluwarsa: kedaluwarsaLain || null } : undefined };
  }
  const tercatat = terpilih.batch.find((b) => b.batchNo === batch) ?? (asal?.batchNo === batch ? asal : undefined);
  return { tempatId: terpilih.id, batch: tercatat && { batchNo: tercatat.batchNo, kedaluwarsa: tercatat.kedaluwarsa } };
}

export const galatTempat = ({ daftar, nilai, terpilih, batch }: PilihanTempat, { batchLain }: IsianTempat): GalatTempat => ({
  tempat: daftar.length > 0 && !nilai ? "Pilih troli atau persediaan tempat obatnya diambil" : null,
  batchLain: terpilih && batch === BATCH_LAIN && !batchLain.trim() ? "Isi nomor batch yang tertulis di kemasannya" : null,
});

export function opsiBatch(
  { batch }: TempatObatDTO, { asal, dijaga, tanggal, satuan }: { asal?: MarEntryDTO["batch"]; dijaga: boolean; tanggal: string; satuan: string },
): { nilai: string; label: string }[] {
  const dulu = asal && !batch.some((b) => b.batchNo === asal.batchNo) ? [{ nilai: asal.batchNo, label: `${asal.batchNo}, tercatat sebelumnya` }] : [];
  return [
    ...batch.map(({ batchNo, kedaluwarsa, jumlah }) => ({
      nilai: batchNo,
      label: `${batchNo}, ${lewatKedaluwarsa(kedaluwarsa, tanggal) ? "sudah kedaluwarsa" : "kedaluwarsa"} ${kedaluwarsa ? tanggalKalender(kedaluwarsa) : ""}, ada ${jumlah} ${satuan}`,
    })),
    ...dulu,
    { nilai: BATCH_LAIN, label: "Batch lain" },
    ...(dijaga ? [] : [{ nilai: TIDAK_TERBACA, label: "Tidak terbaca" }]),
  ];
}
