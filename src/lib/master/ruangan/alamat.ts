import type { AlamatDTO } from "@/lib/schemas/ruangan";

export const ALAMAT_KOSONG: AlamatDTO = {
  jalan: "",
  kelurahan: "",
  kecamatan: "",
  kota: "",
  provinsi: "",
  kodePos: "",
  kodeWilayah: "",
};

export interface AlamatUnit {
  alamat: AlamatDTO;
  ikutAlamatRs?: boolean;
  isRoot?: boolean;
}

export const alamatTerisi = (a: AlamatDTO): boolean => Object.values(a).some((isi: string) => isi.trim() !== "");

export const alamatUnitBaru = (rs: AlamatDTO, induk?: AlamatUnit): Required<Omit<AlamatUnit, "isRoot">> =>
  induk && !induk.isRoot && !induk.ikutAlamatRs && alamatTerisi(induk.alamat)
    ? { alamat: { ...induk.alamat }, ikutAlamatRs: false }
    : { alamat: { ...rs }, ikutAlamatRs: true };
