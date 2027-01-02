import { kondisiCairan, kondisiO2, pemberian, type TerapiLike } from "./aturanTerapi";
import { ALAT_O2_INFO, CAIRAN_INFO, KOMPONEN_INFO, type Cairan, type JenisTerapi, type KomponenDarah } from "./katalogTerapi";

const angka = (nilai: number): string => nilai.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function namaBahan(jenis: Exclude<JenisTerapi, "Oksigen">, instruksi: unknown): string {
  if (jenis === "Transfusi") return KOMPONEN_INFO[(instruksi as { komponen: KomponenDarah }).komponen].singkat;
  const { cairan, cairanLain } = instruksi as { cairan: Cairan; cairanLain?: string };
  return cairan === "Lainnya" ? (cairanLain ?? "Cairan lain") : CAIRAN_INFO[cairan].label;
}

function namaCairan(t: TerapiLike): string {
  const { mlPerJam } = kondisiCairan(t);
  return [namaBahan("Cairan", t.instruksi), mlPerJam !== null && `${angka(mlPerJam)} ml/jam`].filter(Boolean).join(" ");
}

function namaOksigen(t: TerapiLike): string {
  const { alat, flow } = kondisiO2(t);
  return [alat ? ALAT_O2_INFO[alat].label : "Oksigen", flow !== null && `${angka(flow)} L/menit`].filter(Boolean).join(" ");
}

const namaTransfusi = ({ instruksi, catatan }: TerapiLike): string =>
  `Transfusi ${namaBahan("Transfusi", instruksi)}, kantong ke-${pemberian(catatan).jumlahMulai}`;

const NAMA: Record<TerapiLike["jenis"], (t: TerapiLike) => string> = { Cairan: namaCairan, Oksigen: namaOksigen, Transfusi: namaTransfusi };

export const namaTerapi = (t: TerapiLike): string => NAMA[t.jenis](t);

export const terapiBerjalan = ({ status, catatan }: TerapiLike): boolean => status === "Aktif" && pemberian(catatan).berjalan;
