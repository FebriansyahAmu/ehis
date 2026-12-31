import { angkaHasil } from "@/lib/lab/angkaHasil";
import { BANDING_KEADAAN, duaBatas } from "@/lib/intensif/kriteria/batas";
import type { KelompokKriteria, Kriteria } from "@/lib/intensif/kriteria/kriteria";
import { parameterAngka, type KodeParameter } from "@/lib/intensif/kriteria/parameter";
import { KriteriaInput } from "@/lib/schemas/master/kriteriaIntensif";

export interface IsianKriteria {
  kelompok: KelompokKriteria | null;
  teks: string;
  sumber: string;
  otomatis: boolean;
  parameter: KodeParameter | "";
  banding: string;
  nilai: string;
  sampai: string;
}

const KOSONG: IsianKriteria = { kelompok: null, teks: "", sumber: "", otomatis: false, parameter: "", banding: "<", nilai: "", sampai: "" };

const tulis = (n: number): string => String(n).replace(".", ",");

export function dariKriteria(kriteria: Kriteria | null): IsianKriteria {
  if (!kriteria) return KOSONG;
  const { kelompok, teks, sumber, batas } = kriteria;
  if (!batas) return { ...KOSONG, kelompok, teks, sumber };
  return {
    kelompok,
    teks,
    sumber,
    otomatis: true,
    parameter: batas.parameter,
    banding: batas.banding,
    nilai: "nilai" in batas ? tulis(batas.nilai) : "",
    sampai: "sampai" in batas ? tulis(batas.sampai) : "",
  };
}

export function pilihParameter(isian: IsianKriteria, parameter: KodeParameter): IsianKriteria {
  const keadaan = (BANDING_KEADAAN as readonly string[]).includes(isian.banding);
  if (parameterAngka(parameter)) return { ...isian, parameter, banding: keadaan ? "<" : isian.banding };
  return { ...isian, parameter, banding: keadaan ? isian.banding : "ada", nilai: "", sampai: "" };
}

function keBatas({ parameter, banding, nilai, sampai }: IsianKriteria): object {
  if (parameter && !parameterAngka(parameter)) return { parameter, banding };
  return { parameter, banding, nilai: angkaHasil(nilai), ...(duaBatas(banding) && { sampai: angkaHasil(sampai) }) };
}

export const periksaIsian = (isian: IsianKriteria, id: string) =>
  KriteriaInput.safeParse({
    id,
    kelompok: isian.kelompok,
    teks: isian.teks,
    sumber: isian.sumber,
    batas: isian.otomatis ? keBatas(isian) : null,
  });
