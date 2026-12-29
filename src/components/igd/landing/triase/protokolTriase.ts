import type { TriaseLevelDTO, TriaseRecordDTO } from "@/lib/schemas/triaseProtocol";
import { kunciKriteria, type FormTriase, type KriteriaTerpilih } from "./triaseForm";

export type IsianKriteria = Pick<FormTriase, "protocolId" | "protocolKode" | "protocolNama" | "selectedCriteria">;

export const isianKriteria = (p: TriaseRecordDTO, selectedCriteria: KriteriaTerpilih[]): IsianKriteria => ({
  protocolId: p.id,
  protocolKode: p.kode,
  protocolNama: p.nama,
  selectedCriteria,
});

export function pakaiProtokol(form: FormTriase, protokol: readonly TriaseRecordDTO[] | null): FormTriase {
  if (!protokol || protokol.length === 0 || protokol.some((p) => p.id === form.protocolId)) return form;
  const bawaan = protokol.find((p) => p.isDefault) ?? protokol[0];
  return { ...form, ...isianKriteria(bawaan, form.protocolId ? [] : form.selectedCriteria) };
}

export function levelTerberat(p: TriaseRecordDTO | null, terpilih: readonly KriteriaTerpilih[]): TriaseLevelDTO | null {
  if (!p) return null;
  const kode = new Set(terpilih.map((c) => c.levelKode));
  return p.levels.filter((l) => kode.has(l.kode)).sort((a, b) => a.prioritas - b.prioritas)[0] ?? null;
}

function urutanMatriks(p: TriaseRecordDTO): Map<string, number> {
  const kunci = p.parameters.flatMap((baris) =>
    p.levels.flatMap((l) => (baris.values[l.kode] ?? []).map((nilai) => kunciKriteria({ parameterKode: baris.kode, levelKode: l.kode, nilai }))),
  );
  return new Map(kunci.map((k, i) => [k, i]));
}

export function ubahCentang(p: TriaseRecordDTO, terpilih: readonly KriteriaTerpilih[], c: KriteriaTerpilih): KriteriaTerpilih[] {
  const kunci = kunciKriteria(c);
  const tersisa = terpilih.filter((x) => kunciKriteria(x) !== kunci);
  if (tersisa.length < terpilih.length) return tersisa;
  const urutan = urutanMatriks(p);
  const letak = (x: KriteriaTerpilih) => urutan.get(kunciKriteria(x)) ?? urutan.size;
  return [...terpilih, c].sort((a, b) => letak(a) - letak(b));
}
