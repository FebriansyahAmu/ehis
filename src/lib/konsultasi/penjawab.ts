import { cariSmf, SMF_LIST } from "./smf";

export interface DokterPenjawab {
  pegawaiId: string;
  spesialistik: string | null;
}

export interface KonsultasiDituju {
  smfId: string;
  ditujuPegawaiId: string | null;
}

export const smfDokter = ({ spesialistik }: DokterPenjawab): string[] =>
  spesialistik ? SMF_LIST.filter((smf) => smf.spesialistik === spesialistik).map(({ id }) => id) : [];

export const dokterSmf = (dokter: DokterPenjawab, smfId: string): boolean =>
  dokter.spesialistik !== null && dokter.spesialistik === cariSmf(smfId)?.spesialistik;

export const bolehMenjawab = (dokter: DokterPenjawab, { smfId, ditujuPegawaiId }: KonsultasiDituju): boolean =>
  ditujuPegawaiId === dokter.pegawaiId || dokterSmf(dokter, smfId);
