export interface DataDiri {
  tanggalLahir?: string | Date | null;
  tempatLahir?: string | null;
  statusPerkawinan?: string | null;
  alamatKtp?: string | null;
}

export interface Kelengkapan {
  dataLengkap: boolean;
  belumDiisi: string[];
}

interface PasienBerdata extends Omit<DataDiri, "alamatKtp"> {
  dataLengkap: boolean;
  alamat: readonly { jenis: string; alamat: string | null }[];
}

const TANGGAL_LAHIR = "tanggal lahir";
const WAJIB: readonly { isian: keyof DataDiri; sebutan: string }[] = [
  { isian: "tanggalLahir", sebutan: TANGGAL_LAHIR },
  { isian: "tempatLahir", sebutan: "tempat lahir" },
  { isian: "statusPerkawinan", sebutan: "status perkawinan" },
  { isian: "alamatKtp", sebutan: "alamat KTP" },
];

export const dataBelumDiisi = (data: DataDiri): string[] =>
  WAJIB.filter(({ isian }) => !data[isian]).map(({ sebutan }) => sebutan);

export const alamatKtp = (alamat: PasienBerdata["alamat"]): string | null =>
  alamat.find(({ jenis }) => jenis === "KTP")?.alamat ?? null;

export const kelengkapanPasien = ({ dataLengkap, alamat, ...diri }: PasienBerdata): Kelengkapan => ({
  dataLengkap,
  belumDiisi: dataBelumDiisi({ ...diri, alamatKtp: alamatKtp(alamat) }),
});

export function halanganDaftar(unit: string, { dataLengkap, belumDiisi }: Kelengkapan): string | null {
  if (unit === "IGD") return null;
  const tanpaTanggalLahir = unit === "RawatJalan" && belumDiisi.includes(TANGGAL_LAHIR);
  if (dataLengkap && !tanpaTanggalLahir) return null;
  const kurang = dataLengkap ? TANGGAL_LAHIR : belumDiisi.join(", ");
  return kurang ? `Lengkapi data pasien dahulu: ${kurang}` : "Lengkapi data pasien dahulu";
}
