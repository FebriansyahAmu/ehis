import { labelKategori } from "@/components/shared/medical-records/cairan/katalogCairan";
import { SIFAT_SASARAN, tulisSasaran, UKURAN_SASARAN, type Sasaran } from "@/lib/intensif/rencana/sasaran";
import type { IOEntryDTO, IOTipe } from "@/lib/schemas/intakeOutput/intakeOutput";

export const KOLOM_PER_TABEL = 28;

const jumlahKolom = ({ baris }: { baris: readonly unknown[] }): number => baris.length || 1;

export function bagiJam<T extends { baris: readonly unknown[] }>(jam: readonly T[], maks = KOLOM_PER_TABEL): T[][] {
  const semua = jam.reduce((jumlah, satu) => jumlah + jumlahKolom(satu), 0);
  const merata = Math.ceil(semua / Math.ceil(semua / maks));
  const bagian: T[][] = [];
  let terpakai = maks;
  for (const satu of jam) {
    const kolom = jumlahKolom(satu);
    if (terpakai >= merata || terpakai + kolom > maks) {
      bagian.push([]);
      terpakai = 0;
    }
    bagian[bagian.length - 1].push(satu);
    terpakai += kolom;
  }
  return bagian;
}

export const nomorPetugas = (baris: readonly { perawat: string }[]): Map<string, number> =>
  new Map([...new Set(baris.map(({ perawat }) => perawat))].map((nama, i) => [nama, i + 1]));

export interface JumlahKategori {
  label: string;
  volume: number;
}

export function jumlahPerKategori(entri: readonly IOEntryDTO[], tipe: IOTipe): JumlahKategori[] {
  const jumlah = new Map<string, number>();
  for (const { kategori, subKategori, volume, batal, tipe: arah } of entri) {
    if (batal || arah !== tipe) continue;
    const label = [labelKategori(tipe, kategori), subKategori].filter(Boolean).join(", ");
    jumlah.set(label, (jumlah.get(label) ?? 0) + volume);
  }
  return [...jumlah].map(([label, volume]) => ({ label, volume }));
}

const sebutSasaran = (sasaran: Sasaran): string =>
  UKURAN_SASARAN.flatMap((ukuran) => {
    const rentang = sasaran[ukuran];
    return rentang ? [`${SIFAT_SASARAN[ukuran].nama} ${tulisSasaran(ukuran, rentang)}`] : [];
  }).join(", ");

export function sasaranBerlaku(baris: readonly { waktuObservasi: string; sasaran: Sasaran }[]): { sejak: string; isi: string }[] {
  return baris.reduce<{ sejak: string; isi: string }[]>((daftar, { waktuObservasi, sasaran }) => {
    const isi = sebutSasaran(sasaran);
    return isi === (daftar.at(-1)?.isi ?? "") ? daftar : [...daftar, { sejak: waktuObservasi, isi: isi || "Tanpa sasaran" }];
  }, []);
}
