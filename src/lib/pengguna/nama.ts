const GELAR_DEPAN = /^((dr|drg|prof|ns|apt|h|hj|ir|drs)\.?\s+)+/i;
const TANDA_AKSEN = /[\u0300-\u036f]/g;
const USERNAME_MAKS = 60;

const tanpaGelar = (nama: string): string => nama.replace(/,.*$/, "").trim().replace(GELAR_DEPAN, "");

export const rapikanUsername = (teks: string): string =>
  teks.normalize("NFD").replace(TANDA_AKSEN, "").toLowerCase().replace(/\s+/g, ".").replace(/[^a-z0-9.]/g, "").slice(0, USERNAME_MAKS);

export const usulUsername = (nama: string): string =>
  tanpaGelar(nama).split(/\s+/).slice(0, 2).map(rapikanUsername).filter(Boolean).join(".");

export const inisial = (nama: string): string =>
  tanpaGelar(nama).split(/\s+/).slice(0, 2).map((kata) => kata.charAt(0)).join("").toUpperCase();
