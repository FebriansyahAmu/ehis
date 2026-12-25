import { Errors } from "@/lib/errors/appError";
import type { KolomIsi } from "@/lib/dal/cppt/cpptDal";
import type { CpptIsiDTO, CpptItemUpdate, CpptJenis, TbakMetode } from "@/lib/schemas/cppt/cppt";

const NARASI = ["subjektif", "objektif", "asesmen", "planning"] as const;

export function kolomIsi(isi: CpptIsiDTO): KolomIsi {
  const tbak = isi.jenisCatatan === "TBAK";
  const narasi = (medan: (typeof NARASI)[number]) => (tbak ? null : isi[medan] || null);
  return {
    jenisCatatan: isi.jenisCatatan,
    subjektif: narasi("subjektif"),
    objektif: narasi("objektif"),
    asesmen: narasi("asesmen"),
    planning: narasi("planning"),
    instruksi: isi.instruksi || null,
    tbakPemberi: tbak ? isi.tbakPemberi || null : null,
    tbakMetode: tbak ? (isi.tbakMetode ?? null) : null,
    tbakTulis: tbak ? (isi.tbakTulis ?? false) : null,
    tbakBaca: tbak ? (isi.tbakBaca ?? false) : null,
    tbakKonfirmasi: tbak ? (isi.tbakKonfirmasi ?? false) : null,
  };
}

export function bacaIsi(kolom: KolomIsi): CpptIsiDTO {
  return {
    jenisCatatan: kolom.jenisCatatan as CpptJenis,
    subjektif: kolom.subjektif ?? undefined,
    objektif: kolom.objektif ?? undefined,
    asesmen: kolom.asesmen ?? undefined,
    planning: kolom.planning ?? undefined,
    instruksi: kolom.instruksi ?? undefined,
    tbakPemberi: kolom.tbakPemberi ?? undefined,
    tbakMetode: (kolom.tbakMetode as TbakMetode | null) ?? undefined,
    tbakTulis: kolom.tbakTulis ?? undefined,
    tbakBaca: kolom.tbakBaca ?? undefined,
    tbakKonfirmasi: kolom.tbakKonfirmasi ?? undefined,
  };
}

export function pasangPerubahanIsi(lama: CpptIsiDTO, perubahan: Omit<CpptItemUpdate, "expectedVersion">): CpptIsiDTO {
  return {
    jenisCatatan: perubahan.jenisCatatan ?? lama.jenisCatatan,
    subjektif: perubahan.subjektif ?? lama.subjektif,
    objektif: perubahan.objektif ?? lama.objektif,
    asesmen: perubahan.asesmen ?? lama.asesmen,
    planning: perubahan.planning ?? lama.planning,
    instruksi: perubahan.instruksi ?? lama.instruksi,
    tbakPemberi: perubahan.tbakPemberi ?? lama.tbakPemberi,
    tbakMetode: perubahan.tbakMetode ?? lama.tbakMetode,
    tbakTulis: perubahan.tbakTulis ?? lama.tbakTulis,
    tbakBaca: perubahan.tbakBaca ?? lama.tbakBaca,
    tbakKonfirmasi: perubahan.tbakKonfirmasi ?? lama.tbakKonfirmasi,
  };
}

export function pastikanLengkap(isi: CpptIsiDTO): void {
  if (isi.jenisCatatan === "TBAK") {
    if (isi.tbakPemberi && isi.instruksi && isi.tbakTulis && isi.tbakBaca && isi.tbakKonfirmasi) return;
    throw Errors.validation(
      "TBAK wajib: pemberi instruksi, isi instruksi, dan ketiga langkah Tulis–Baca–Konfirmasi",
    );
  }
  if (!isi.instruksi && !NARASI.some((medan) => isi[medan])) throw Errors.validation("Catatan tidak boleh kosong");
}

export const isiSama = (a: KolomIsi, b: KolomIsi): boolean =>
  (Object.keys(a) as (keyof KolomIsi)[]).every((medan) => a[medan] === b[medan]);
