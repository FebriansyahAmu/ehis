import type { Prioritas } from "@/lib/intensif/kriteria/penilaian";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { KeadaanBed } from "@/lib/ruangan/okupansi";
import type { KunjunganListItemDTO } from "@/lib/schemas/kunjungan";

export interface IdentitasIntensifDTO {
  kunjunganId: string;
  nama: string;
  noRm: string;
  gender: "L" | "P";
  usia: string | null;
  dpjpNama: string | null;
}

export interface PasienIntensifDTO extends IdentitasIntensifDTO {
  belumDiadmisi: boolean;
  bisaDibuka: boolean;
  hariKe: number;
  ventilator: { invasif: boolean; mulaiAt: string } | null;
  vasoaktif: string[];
  prioritas: Prioritas | null;
  siapKeluar: boolean;
  menungguDokter: boolean;
  tandaVital: { map: number | null; spo2: number; waktu: string } | null;
  pantauan: { jatuhTempoAt: string; lewatMenit: number };
  pindahKe: string | null;
}

export interface BedIntensifDTO {
  id: string;
  kode: string;
  nama: string;
  state: KeadaanBed;
  pasien: PasienIntensifDTO | null;
  atasNama: string | null;
}

export interface RuanganIntensifDTO {
  id: string;
  nama: string;
  jenis: JenisIntensif;
  bed: BedIntensifDTO[];
  tanpaBed: PasienIntensifDTO[];
}

export type AdmisiIntensifDTO = Pick<KunjunganListItemDTO, "id" | "version" | "unit" | "poli" | "waktuKunjungan" | "noKunjungan"> & {
  pasien: { nama: string };
  sep: { noSep: string | null; status: string } | null;
};

export interface MenungguIntensifDTO extends IdentitasIntensifDTO {
  cara: { jenis: "admisi"; kunjungan: AdmisiIntensifDTO } | { jenis: "pindah"; mutasiId: string };
  asal: string;
  ruanganNama: string;
  bedNama: string | null;
  sejakAt: string;
  bisaDiterima: boolean;
}

export interface PapanIntensifDTO {
  ruangan: RuanganIntensifDTO[];
  menunggu: MenungguIntensifDTO[];
}
