export interface SuratKontrol {
  dokterId: string | null;
  poliKontrol: string;
  noReferensi: string | null;
}

export interface TujuanKontrol {
  dokterId: string;
  kodeBpjs: string | null;
}

export const suratUntuk = <T extends SuratKontrol>(
  surat: readonly T[],
  { dokterId, kodeBpjs }: TujuanKontrol,
): T | undefined =>
  surat.find((s) => s.dokterId === dokterId && (!s.poliKontrol || !kodeBpjs || s.poliKontrol === kodeBpjs));
