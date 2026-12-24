import type { KunjunganFarmasiDTO, TiketFarmasiDTO } from "@/lib/schemas/antrean/anjunganFarmasi";
import type { LayarApm } from "../RangkaApm";
import type { AksiPermintaan } from "../usePermintaan";

export type NamaLayarFarmasi = "beranda" | "nama" | "pilih" | "tiket";

export interface IsianFarmasi {
  kode: string;
  nama: string;
  lahir: string;
}

export interface StateFarmasi extends LayarApm<NamaLayarFarmasi> {
  isian: IsianFarmasi;
  kunjungan: KunjunganFarmasiDTO[];
  tiket: TiketFarmasiDTO | null;
}

export const AWAL: StateFarmasi = {
  layar: "beranda",
  arah: "mundur",
  sibuk: false,
  galat: null,
  isian: { kode: "", nama: "", lahir: "" },
  kunjungan: [],
  tiket: null,
};

export type AksiFarmasi =
  | { type: "isi"; isian: Partial<IsianFarmasi> }
  | { type: "pakaiNama" }
  | { type: "pilih"; kunjungan: KunjunganFarmasiDTO[] }
  | { type: "terbit"; tiket: TiketFarmasiDTO }
  | { type: "mundur" }
  | { type: "ulang" }
  | AksiPermintaan;

const maju = (s: StateFarmasi, layar: NamaLayarFarmasi, ubah: Partial<StateFarmasi> = {}): StateFarmasi => ({
  ...s,
  ...ubah,
  layar,
  arah: "maju",
  sibuk: false,
  galat: null,
});

export function reducer(s: StateFarmasi, a: AksiFarmasi): StateFarmasi {
  switch (a.type) {
    case "ulang":
      return AWAL;
    case "isi":
      return { ...s, galat: null, isian: { ...s.isian, ...a.isian } };
    case "pakaiNama":
      return maju(s, "nama");
    case "pilih":
      return maju(s, "pilih", { kunjungan: a.kunjungan });
    case "terbit":
      return maju(s, "tiket", { tiket: a.tiket });
    case "mundur":
      return s.layar === "pilih" ? { ...s, layar: "nama", arah: "mundur", galat: null, kunjungan: [] } : AWAL;
    case "mulai":
      return { ...s, sibuk: true, galat: null };
    case "gagal":
      return { ...s, sibuk: false, galat: a.galat };
  }
}

export const adaDataPasien = ({ layar, isian }: StateFarmasi): boolean =>
  layar === "nama" || layar === "pilih" || (layar === "beranda" && isian.kode !== "");
