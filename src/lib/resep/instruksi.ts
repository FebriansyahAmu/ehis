interface Instruksi {
  dokterPegawaiId: string | null;
  pada: string;
  dikonfirmasi: string | null;
}

const BATAS_KONFIRMASI_MS = 86_400_000;

export const belumDikonfirmasi = ({ dikonfirmasi }: Pick<Instruksi, "dikonfirmasi">): boolean => !dikonfirmasi;

export const lewatKonfirmasi = (i: Instruksi, kini: number): boolean =>
  belumDikonfirmasi(i) && kini - Date.parse(i.pada) > BATAS_KONFIRMASI_MS;

export const menungguDokter = (i: Instruksi, pegawaiId: string | null | undefined): boolean =>
  !!pegawaiId && belumDikonfirmasi(i) && i.dokterPegawaiId === pegawaiId;
