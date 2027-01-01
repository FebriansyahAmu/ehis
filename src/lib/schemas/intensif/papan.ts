import type { LuarSasaran } from "@/lib/intensif/rencana/sasaran";
import type { Prioritas } from "@/lib/intensif/kriteria/penilaian";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { KeadaanBed } from "@/lib/ruangan/okupansi";
import type { RingkasResusitasiDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { JawabanIntensifDTO } from "./jawaban";

export interface IdentitasIntensifDTO {
  kunjunganId: string;
  nama: string;
  noRm: string;
  gender: "L" | "P";
  usia: string | null;
  dpjpNama: string | null;
}

export interface UkuranPapan {
  nilai: string | null;
  alasan: string | null;
  waktu: string;
  luar: LuarSasaran | null;
}

export interface PasienIntensifDTO extends IdentitasIntensifDTO {
  belumDiadmisi: boolean;
  bisaDibuka: boolean;
  hariKe: number;
  resusitasi: RingkasResusitasiDTO;
  ventilator: { invasif: boolean; mulaiAt: string } | null;
  vasoaktif: string[];
  prioritas: Prioritas | null;
  kriteriaBelum: boolean;
  siapKeluarMenit: number | null;
  kembaliJam: number | null;
  menungguDokter: boolean;
  tandaVital: { map: UkuranPapan | null; spo2: UkuranPapan | null; waktu: string } | null;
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

export interface MenungguIntensifDTO extends IdentitasIntensifDTO {
  mutasiId: string | null;
  asal: string;
  ruanganNama: string;
  bedNama: string | null;
  sejakAt: string;
  lembarTransfer: boolean | null;
  kembaliJam: number | null;
  jawaban: JawabanIntensifDTO | null;
  perluJawaban: boolean;
  bisaMenjawab: boolean;
  bisaTiba: boolean;
}

export interface KonfirmasiIntensifDTO {
  id: string;
  kunjunganId: string;
  nama: string;
  noRm: string;
  ruanganNama: string;
  keputusan: string;
  alasan: string | null;
  penilai: string;
  dinilaiAt: string;
}

export interface PapanIntensifDTO {
  ruangan: RuanganIntensifDTO[];
  menunggu: MenungguIntensifDTO[];
  perluKonfirmasi: KonfirmasiIntensifDTO[];
}
