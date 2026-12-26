import type { IsiCatatan, IsiLanjutan, ObatTerkait } from "@/lib/schemas/farmasi/klinis";
import { posisiNilai } from "./aturan";
import { KAUSALITAS } from "./katalog";

export interface IsiCppt {
  subjektif: string | null;
  objektif: string | null;
  asesmen: string;
  planning: string;
  instruksi: string | null;
}

const sebutObat = (obat: readonly ObatTerkait[]): string => obat.map((o) => o.nama).join(", ");

export function cpptMasalah({ kategori, uraian, rekomendasi, dokter }: IsiCatatan["Masalah"], obat: readonly ObatTerkait[]): IsiCppt {
  return {
    subjektif: null,
    objektif: obat.length > 0 ? `Obat: ${sebutObat(obat)}` : null,
    asesmen: `Masalah terkait obat, ${kategori.toLowerCase()}: ${uraian}`,
    planning: rekomendasi,
    instruksi: `Diberitahukan kepada ${dokter}`,
  };
}

export function cpptEfekSamping(isi: IsiCatatan["EfekSamping"], obat: readonly ObatTerkait[], jam: string): IsiCppt {
  const kausalitas = KAUSALITAS.find((k) => k.nilai === isi.kausalitas)?.label;
  return {
    subjektif: isi.uraian ?? null,
    objektif: `${isi.gejala.join(", ")}, mulai ${jam}`,
    asesmen: [
      `Dugaan efek samping obat: ${sebutObat(obat)}`,
      isi.serius.length > 0 ? `serius (${isi.serius.join(", ").toLowerCase()})` : "tidak serius",
      kausalitas && `kausalitas ${kausalitas.toLowerCase()}`,
      isi.alergi && `dicatat sebagai alergi derajat ${isi.alergi.toLowerCase()}`,
    ].filter(Boolean).join("; "),
    planning: `Obat ${isi.tindakan.toLowerCase()}. Kesudahan: ${isi.kesudahan.toLowerCase()}`,
    instruksi: null,
  };
}

export function cpptHasil(
  { tujuan, parameter }: IsiCatatan["Pemantauan"], obat: readonly ObatTerkait[], { nilai, penilaian, rekomendasi }: Extract<IsiLanjutan, { jenis: "Hasil" }>,
  sebutWaktu: (iso: string) => string,
): IsiCppt | null {
  if (!rekomendasi) return null;
  const tulis = nilai.flatMap(({ parameter: id, nilai: angka, asal, diperiksa }) => {
    const p = parameter.find((x) => x.id === id);
    if (!p) return [];
    const posisi = posisiNilai(angka, p);
    return [[
      `${p.nama} ${angka}${p.satuan ? ` ${p.satuan}` : ""}${posisi && posisi !== "dalam target" ? ` (${posisi} target)` : ""}`,
      asal && diperiksa && `${asal} ${sebutWaktu(diperiksa)}`,
    ].filter(Boolean).join(", ")];
  });
  return {
    subjektif: null,
    objektif: tulis.join("\n"),
    asesmen: `Pemantauan terapi ${sebutObat(obat)}, tujuan ${tujuan}: ${penilaian.toLowerCase()}`,
    planning: rekomendasi,
    instruksi: null,
  };
}
