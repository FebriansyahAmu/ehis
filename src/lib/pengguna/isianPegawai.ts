import { keTeksTanggal, uraiTanggalLahir } from "@/lib/pasien/tanggalLahir";
import { wajibSpesialistik } from "@/lib/pengguna/opsiPegawai";
import { gabungUnitKerja, pisahUnitKerja } from "@/lib/pengguna/unitKerja";
import { galatIsian, type GalatIsian } from "@/lib/schemas/galatIsian";
import {
  CreatePegawaiInput, StatusPegawai, UpdatePegawaiInput, type JenisKelamin, type PegawaiDTO,
} from "@/lib/schemas/pegawai";

export interface IsianPegawai {
  nik: string;
  nip: string;
  namaLengkap: string;
  gelarDepan: string;
  gelarBelakang: string;
  jenisKelamin: JenisKelamin | null;
  agama: string;
  tempatLahir: string;
  tanggalLahir: string;
  statusPegawai: StatusPegawai | null;
  profesi: string;
  spesialistik: string;
  unitKerja: string[];
  noHp: string;
  email: string;
  alamat: string;
}

export const PEGAWAI_KOSONG: IsianPegawai = {
  nik: "", nip: "", namaLengkap: "", gelarDepan: "", gelarBelakang: "", jenisKelamin: null, agama: "", tempatLahir: "", tanggalLahir: "",
  statusPegawai: null, profesi: "", spesialistik: "", unitKerja: [], noHp: "", email: "", alamat: "",
};

const TanpaNik = CreatePegawaiInput.omit({ nik: true });

export function dariPegawai(pegawai: PegawaiDTO): IsianPegawai {
  return {
    nik: "",
    nip: pegawai.nip,
    namaLengkap: pegawai.namaLengkap,
    gelarDepan: pegawai.gelarDepan ?? "",
    gelarBelakang: pegawai.gelarBelakang ?? "",
    jenisKelamin: pegawai.jenisKelamin,
    agama: pegawai.agama ?? "",
    tempatLahir: pegawai.tempatLahir ?? "",
    tanggalLahir: keTeksTanggal(pegawai.tanggalLahir ?? ""),
    statusPegawai: StatusPegawai.safeParse(pegawai.statusPegawai).data ?? null,
    profesi: pegawai.profesi ?? "",
    spesialistik: pegawai.spesialistik ?? "",
    unitKerja: pisahUnitKerja(pegawai.unitKerja),
    noHp: pegawai.noHp ?? "",
    email: pegawai.email ?? "",
    alamat: pegawai.alamat ?? "",
  };
}

function nilaiServer(isian: IsianPegawai): [string, string | undefined][] {
  const tanggal = uraiTanggalLahir(isian.tanggalLahir);
  const rapi = {
    ...isian,
    spesialistik: wajibSpesialistik(isian.profesi) ? isian.spesialistik : "",
    unitKerja: gabungUnitKerja(isian.unitKerja),
    tanggalLahir: tanggal?.ok ? tanggal.ymd : "",
  };
  return Object.entries(rapi).map(([medan, nilai]) => [medan, nilai?.trim() || undefined]);
}

export function galatPegawai(isian: IsianPegawai, baru: boolean): GalatIsian {
  const tanggal = uraiTanggalLahir(isian.tanggalLahir);
  return {
    ...galatIsian((baru ? CreatePegawaiInput : TanpaNik).safeParse(Object.fromEntries(nilaiServer(isian)))),
    ...(isian.profesi ? {} : { profesi: "Pilih profesi" }),
    ...(wajibSpesialistik(isian.profesi) && !isian.spesialistik ? { spesialistik: "Pilih bidang spesialisnya" } : {}),
    ...(tanggal?.ok === false ? { tanggalLahir: tanggal.pesan } : {}),
  };
}

export const pegawaiBaru = (isian: IsianPegawai): CreatePegawaiInput => CreatePegawaiInput.parse(Object.fromEntries(nilaiServer(isian)));

export function perubahanPegawai(awal: IsianPegawai, isian: IsianPegawai, expectedVersion: number): UpdatePegawaiInput | null {
  const lama = new Map(nilaiServer(awal));
  const diubah = nilaiServer(isian).filter(([medan, nilai]) => nilai !== lama.get(medan));
  if (diubah.length === 0) return null;
  return UpdatePegawaiInput.parse({ ...Object.fromEntries(diubah.map(([medan, nilai]) => [medan, nilai ?? null])), expectedVersion });
}
