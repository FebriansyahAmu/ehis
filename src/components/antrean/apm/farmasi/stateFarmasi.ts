import type { KunjunganFarmasiDTO, TiketFarmasiDTO } from "@/lib/schemas/antrean/anjunganFarmasi";
import type { LayarApm } from "../RangkaApm";
import type { AksiPermintaan } from "../usePermintaan";

export type CaraCari = "nama" | "nomor";
export type NamaLayarFarmasi = "beranda" | CaraCari | "pilih" | "tiket";

export interface IsianFarmasi {
  kode: string;
  nama: string;
  kunci: string;
  lahir: string;
}

export interface StateFarmasi extends LayarApm<NamaLayarFarmasi> {
  isian: IsianFarmasi;
  cara: CaraCari;
  kunjungan: KunjunganFarmasiDTO[];
  tiket: TiketFarmasiDTO | null;
}

export const AWAL: StateFarmasi = {
  layar: "beranda",
  arah: "mundur",
  sibuk: false,
  galat: null,
  isian: { kode: "", nama: "", kunci: "", lahir: "" },
  cara: "nama",
  kunjungan: [],
  tiket: null,
};

export type AksiFarmasi =
  | { type: "isi"; isian: Partial<IsianFarmasi> }
  | { type: "cariDengan"; cara: CaraCari }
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
    case "cariDengan":
      return maju(s, a.cara, { cara: a.cara });
    case "pilih":
      return maju(s, "pilih", { kunjungan: a.kunjungan });
    case "terbit":
      return maju(s, "tiket", { tiket: a.tiket });
    case "mundur":
      return s.layar === "pilih" ? { ...s, layar: s.cara, arah: "mundur", galat: null, kunjungan: [] } : AWAL;
    case "mulai":
      return { ...s, sibuk: true, galat: null };
    case "gagal":
      return { ...s, sibuk: false, galat: a.galat };
  }
}

export const adaDataPasien = ({ layar, isian }: StateFarmasi): boolean =>
  layar === "beranda" ? isian.kode !== "" : layar !== "tiket";
