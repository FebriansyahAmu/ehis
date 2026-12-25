import { angkaHasil } from "@/lib/lab/angkaHasil";
import { hitungDelta, type Delta } from "@/lib/lab/deltaCheck";
import type { TitikTrenDTO, TrenParameterDTO } from "@/lib/schemas/lab/trenLab";

export interface TitikTren extends TitikTrenDTO {
  angka: number | null;
  delta: Delta | null;
}

export interface TitikGrafik extends TitikTren {
  angka: number;
  x: number;
  y: number;
}

export interface SkalaTren {
  titik: TitikGrafik[];
  pita: { atas: number; tinggi: number } | null;
}

export function denganDelta({ nama, satuan, titik }: TrenParameterDTO): TitikTren[] {
  let lalu: number | null = null;
  return titik.map((t) => {
    const angka = angkaHasil(t.nilai);
    const delta = angka !== null && lalu !== null ? hitungDelta(angka, lalu, nama, satuan) : null;
    lalu = angka ?? lalu;
    return { ...t, angka, delta };
  });
}

const adaAngka = (t: TitikTren): t is TitikTren & { angka: number } => t.angka !== null;

export function skalaTren(titik: readonly TitikTren[], batas: { nilaiMin: number | null; nilaiMax: number | null }): SkalaTren {
  const berangka = titik.filter(adaAngka);
  if (berangka.length === 0) return { titik: [], pita: null };
  const nilai = [...berangka.map((t) => t.angka), batas.nilaiMin, batas.nilaiMax].filter((n) => n !== null);
  const bawah = Math.min(...nilai);
  const rentang = Math.max(...nilai) - bawah || 1;
  const waktu = berangka.map((t) => Date.parse(t.waktu));
  const lama = waktu[waktu.length - 1] - waktu[0];
  const y = (n: number) => 100 - ((n - bawah) / rentang) * 100;
  const { nilaiMin, nilaiMax } = batas;
  return {
    titik: berangka.map((t, i) => ({ ...t, x: lama ? ((waktu[i] - waktu[0]) / lama) * 100 : 50, y: y(t.angka) })),
    pita: nilaiMin === null || nilaiMax === null ? null : { atas: y(nilaiMax), tinggi: y(nilaiMin) - y(nilaiMax) },
  };
}

export function urutkanParameter(parameter: readonly TrenParameterDTO[], labOrderId: string): TrenParameterDTO[] {
  const diOrderIni = (p: TrenParameterDTO) => p.titik.some((t) => t.labOrderId === labOrderId);
  return [...parameter].sort((a, b) => Number(diOrderIni(b)) - Number(diOrderIni(a)));
}
