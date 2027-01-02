import { useState } from "react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useTerpotong } from "@/hooks/useTerpotong";
import type { CpptEntryDTO } from "@/lib/schemas/cppt/cppt";
import { cn } from "@/lib/ui/utils";
import { areasFor, SOAP_AREAS, type CPPTFieldKey } from "../../cpptShared";

const KOLOM: Record<CPPTFieldKey, string> = {
  subjektif: "flex-[1_1_10rem] bg-sky-50/60 ring-sky-100",
  objektif: "flex-[1.5_1_12rem] bg-teal-50/60 ring-teal-100",
  asesmen: "flex-[1_1_10rem] bg-amber-50/70 ring-amber-200/60",
  planning: "flex-[1_1_10rem] bg-emerald-50/70 ring-emerald-100",
  instruksi: "flex-[1_1_10rem] bg-rose-50/60 ring-rose-100",
};

const INSTRUKSI = SOAP_AREAS.filter(({ key }) => key === "instruksi");

export function bagianCatatan(catatan: CpptEntryDTO) {
  const bagian = areasFor(catatan.jenisCatatan);
  return (bagian.some(({ key }) => key === "instruksi") ? bagian : [...bagian, ...INSTRUKSI])
    .map(({ key, label, badge, badgeCls }) => ({ kunci: key, label: label.split(" · ").at(-1) ?? label, huruf: badge, warna: badgeCls, isi: catatan[key] }))
    .filter(({ isi }) => isi?.trim());
}

export function HurufBagian({ huruf, warna }: { huruf: string; warna: string }) {
  return <span aria-hidden="true" className={cn("grid size-4.5 shrink-0 place-items-center rounded text-[11px] font-bold", warna)}>{huruf}</span>;
}

export function IsiCatatan({ catatan }: { catatan: CpptEntryDTO }) {
  const [lengkap, setLengkap] = useState(false);
  const { terpotong, wadahRef } = useTerpotong("dd");

  return (
    <>
      <dl ref={wadahRef} className="flex flex-wrap gap-2">
        {bagianCatatan(catatan).map(({ kunci, label, huruf, warna, isi }) => (
          <div key={kunci} className={cn("min-w-0 rounded-lg p-2.5 ring-1 ring-inset", KOLOM[kunci])}>
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800"><HurufBagian huruf={huruf} warna={warna} />{label}</dt>
            <dd className={cn("mt-1.5 text-xs/relaxed break-words whitespace-pre-line text-slate-900", !lengkap && "line-clamp-6")}>{isi}</dd>
          </div>
        ))}
      </dl>
      {(terpotong || lengkap) && (
        <Button type="button" variant="ghost" size="xs" aria-expanded={lengkap} className={cn(SENTUH, "mt-1 -ml-2 text-emerald-800 hover:text-emerald-900")} onClick={() => setLengkap(!lengkap)}>
          {lengkap ? "Ringkas lagi" : "Tampilkan lengkap"}
        </Button>
      )}
    </>
  );
}
