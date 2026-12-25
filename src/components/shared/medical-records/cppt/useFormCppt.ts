import { useCallback, useMemo, useState } from "react";
import type { CPPTEntry, CPPTJenis, CPPTProfesi } from "@/lib/data";
import { useCatatDraf } from "@/hooks/useCatatDraf";
import type { LanjutanIsian } from "@/hooks/useIsianDraf";
import { EMPTY_FORM, entryToForm, hasContent, type CPPTForm } from "./cpptForm";
import { DRAF_CPPT, catatanBerubah, editBerubah, sebutIsian, selaraskanEdit, type CatatanBaru, type IsianCppt } from "./drafCppt";

export function useFormCppt(subjek: string, bawaan: { profesi: CPPTProfesi; jenis: CPPTJenis }) {
  const [draf] = useState(() => DRAF_CPPT.baca(subjek));
  const [kosong] = useState<CatatanBaru>(() => ({ ...EMPTY_FORM, profesi: null, jenis: bawaan.jenis }));
  const [isi, setIsi] = useState<IsianCppt>(() => draf?.isi ?? { baru: kosong, edit: null });
  const [pada, setPada] = useState(draf?.pada);
  const [dilanjutkan, setDilanjutkan] = useState(draf !== null);

  const { baru, edit } = isi;
  const diedit = editBerubah(isi);
  const dicatat = useMemo(() => ({ baru, edit: diedit ? edit : null }), [baru, edit, diedit]);
  const tertahan = sebutIsian(isi);
  const berisi = diedit || hasContent(baru);
  useCatatDraf(DRAF_CPPT, subjek, dicatat, berisi ? "berubah" : "tetap", pada);

  const form: CPPTForm = edit ? edit.isian : { ...baru, profesi: baru.profesi ?? bawaan.profesi };
  const lanjutan: LanjutanIsian | null =
    dilanjutkan && berisi && draf ? { pada: draf.pada, dasarBerubah: catatanBerubah(draf.isi.edit, edit) } : null;

  function ganti(perbarui: (kini: IsianCppt) => IsianCppt) {
    setIsi(perbarui);
    setPada(Date.now());
  }

  function ubah(patch: Partial<CPPTForm>) {
    ganti((k) => (k.edit ? { ...k, edit: { ...k.edit, isian: { ...k.edit.isian, ...patch } } } : { ...k, baru: { ...k.baru, ...patch } }));
  }

  function salin(isian: CPPTForm) {
    ganti(() => ({ baru: isian, edit: null }));
    setDilanjutkan(false);
  }

  const mulaiEdit = (entri: CPPTEntry) => ganti((k) => ({ ...k, edit: { entri, isian: entryToForm(entri) } }));
  const tutupEdit = () => ganti((k) => ({ ...k, edit: null }));

  function kosongkan() {
    DRAF_CPPT.buang(subjek);
    setIsi({ baru: kosong, edit: null });
    setDilanjutkan(false);
  }

  function tandaiTersimpan() {
    if (edit && hasContent(baru)) tutupEdit();
    else kosongkan();
  }

  const selaraskan = useCallback((entries: readonly CPPTEntry[]) => setIsi((k) => selaraskanEdit(k, entries)), []);

  return { form, edit, tertahan, lanjutan, ubah, salin, mulaiEdit, tutupEdit, kosongkan, tandaiTersimpan, selaraskan };
}
