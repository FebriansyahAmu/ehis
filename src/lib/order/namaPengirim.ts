interface Pengirim {
  penulis: string;
  dpjp: string | null;
}

export const pengirimDanDpjp = ({ penulis, dpjp }: Pengirim): string[] =>
  [...new Set([penulis, dpjp])].filter((nama): nama is string => !!nama);

export const namaPengirim = ({ penulis, dpjp }: Pengirim): string =>
  !dpjp || dpjp === penulis ? penulis : `${penulis} · DPJP ${dpjp}`;
