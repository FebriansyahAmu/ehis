import type { CpptEntryDTO } from "@/lib/schemas/cppt/cppt";
import { areasFor } from "../../cpptShared";

export function bagianCatatan(catatan: CpptEntryDTO) {
  const bagian = areasFor(catatan.jenisCatatan).map(({ key, label }) => ({ kunci: key, label: label.split(" · ").at(-1) ?? label, isi: catatan[key] }));
  const instruksi = bagian.some(({ kunci }) => kunci === "instruksi") ? [] : [{ kunci: "instruksi" as const, label: "Instruksi", isi: catatan.instruksi }];
  return [...bagian, ...instruksi].filter(({ isi }) => isi?.trim());
}

export function IsiCatatan({ catatan }: { catatan: CpptEntryDTO }) {
  return (
    <dl className="grid gap-x-3 gap-y-1 text-xs/relaxed @md:grid-cols-[5.5rem_minmax(0,1fr)]">
      {bagianCatatan(catatan).map(({ kunci, label, isi }) => (
        <div key={kunci} className="@md:contents">
          <dt className="text-[11px]/relaxed font-medium text-slate-600">{label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-line text-slate-900">{isi}</dd>
        </div>
      ))}
    </dl>
  );
}
