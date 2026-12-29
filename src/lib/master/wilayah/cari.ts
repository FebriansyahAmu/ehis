export const BATAS_CARI_WILAYAH = { min: 2, maks: 60 };

export type SyaratCari = { jenis: "kode"; digit: string } | { jenis: "nama"; kata: string };

const HANYA_KODE = /^[\d.\s]+$/;
const SEBUTAN_TINGKAT = /^(?:provinsi|prov\.?|kecamatan|kec\.?|kelurahan|kel\.?|desa)\s+/;
const SINGKATAN_KABUPATEN = /^kab\.?\s+/;

export function uraiCari(teks: string): SyaratCari {
  const rapi = teks.trim().replace(/\s+/g, " ").toLowerCase();
  const digit = rapi.replace(/\D/g, "");
  if (HANYA_KODE.test(rapi) && digit.length >= BATAS_CARI_WILAYAH.min) return { jenis: "kode", digit };
  const kata = rapi.replace(SINGKATAN_KABUPATEN, "kabupaten ").replace(SEBUTAN_TINGKAT, "");
  return { jenis: "nama", kata: kata.length < BATAS_CARI_WILAYAH.min ? rapi : kata };
}

export type PotonganTeks = [awal: string, cocok: string, akhir: string];

export function potongCocok(teks: string, kata: string): PotonganTeks {
  const mulai = kata ? teks.toLowerCase().indexOf(kata.toLowerCase()) : -1;
  if (mulai < 0) return [teks, "", ""];
  const akhir = mulai + kata.length;
  return [teks.slice(0, mulai), teks.slice(mulai, akhir), teks.slice(akhir)];
}
