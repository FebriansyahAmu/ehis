import type { CPPTEntry, CPPTProfesi } from "@/lib/data";
import { pasangPerubahan, samaIsi } from "@/lib/draf/gabungIsian";
import { jenisDraf } from "@/lib/draf/simpananDraf";
import { entryToForm, hasContent, type CPPTForm } from "./cpptForm";

export type CatatanBaru = Omit<CPPTForm, "profesi"> & { profesi: CPPTProfesi | null };

export interface EditCatatan {
  entri: CPPTEntry;
  isian: CPPTForm;
}

export interface IsianCppt {
  baru: CatatanBaru;
  edit: EditCatatan | null;
}

export const DRAF_CPPT = jenisDraf<IsianCppt>("cppt", "Catatan CPPT");

export const editBerubah = ({ edit }: IsianCppt): boolean => edit !== null && !samaIsi(edit.isian, entryToForm(edit.entri));

export const catatanBerubah = (lama: EditCatatan | null, kini: EditCatatan | null): boolean =>
  lama !== null && kini?.entri.id === lama.entri.id && !samaIsi(entryToForm(lama.entri), entryToForm(kini.entri));

export function sebutIsian(isi: IsianCppt): { baru: string[]; edit: string[] } {
  return {
    baru: hasContent(isi.baru) ? ["Catatan CPPT baru"] : [],
    edit: isi.edit && editBerubah(isi) ? [`Perubahan catatan ${isi.edit.entri.penulis}, ${isi.edit.entri.waktu}`] : [],
  };
}

export function selaraskanEdit(isi: IsianCppt, entries: readonly CPPTEntry[]): IsianCppt {
  const { edit } = isi;
  const entri = edit && entries.find((e) => e.id === edit.entri.id);
  if (!edit || !entri) return isi;
  return { ...isi, edit: { entri, isian: pasangPerubahan({ dasar: entryToForm(edit.entri), isian: edit.isian }, entryToForm(entri)) } };
}
