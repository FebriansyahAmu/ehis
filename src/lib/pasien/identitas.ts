import { infoDariNik } from "./nik";

const NAMA_SEMENTARA = /^(TN|NY)\. ANONYM/i;
const AWAL_TAHUN = /-01-01$/;
const TANPA_ABAD = 2;

interface Identitas {
  nama: string;
  tanggalLahir: string;
  nik: string;
}

export const namaSementara = (nama: string): boolean => NAMA_SEMENTARA.test(nama.trim());

export const masihPerkiraan = ({ tanggalLahir, nik }: Omit<Identitas, "nama">): boolean =>
  AWAL_TAHUN.test(tanggalLahir) &&
  infoDariNik(nik)?.tanggalLahir.slice(TANPA_ABAD) !== tanggalLahir.slice(TANPA_ABAD);

export const identitasDiketahui = ({ nama, ...lahir }: Identitas): boolean =>
  lahir.nik !== "" && lahir.tanggalLahir !== "" && !namaSementara(nama) && !masihPerkiraan(lahir);
