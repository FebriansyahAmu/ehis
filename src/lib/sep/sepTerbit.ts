export interface KeadaanSep {
  status: string;
  noSep: string | null;
  deletedAt: Date | null;
}

export const sepTerbit = (sep: KeadaanSep | null): boolean =>
  sep !== null && sep.status === "Terbit" && sep.noSep !== null && sep.deletedAt === null;
