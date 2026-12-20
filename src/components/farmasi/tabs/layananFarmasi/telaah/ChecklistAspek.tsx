"use client";

// Satu aspek pengkajian resep (PMK 72/2016: administratif · farmasetis · klinis) sebagai
// fieldset + legend. Tiap butir = kotak centang berlabel; "Centang semua" untuk aspek yang memang
// lengkap. Butir yang terisi dari e-resep ditandai agar apoteker tahu asalnya.

import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { TelaahGroup } from "@/components/farmasi/farmasiShared";
import { BarisCentang, Kemajuan } from "../layananShared";

export const idButir = (prefix: string, linkId: string) => `${prefix}-${linkId}`;

export default function ChecklistAspek({
  prefix, grup, answers, onToggle, onSemua, tandaiKurang,
}: {
  prefix: string;
  grup: TelaahGroup;
  answers: Record<string, boolean>;
  onToggle: (linkId: string, v: boolean) => void;
  onSemua: (v: boolean) => void;
  /** Sesudah percobaan simpan gagal → butir kosong disorot. */
  tandaiKurang: boolean;
}) {
  const n = grup.items.filter((it) => answers[it.linkId]).length;
  const total = grup.items.length;
  const lengkap = n === total;

  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white">
      <legend className="sr-only">Aspek {grup.label}</legend>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-slate-100 px-4 py-2.5">
        <p aria-hidden="true" className="flex flex-1 items-center gap-1.5 text-sm font-semibold text-slate-900">
          {lengkap && <CheckCircle2 className="size-4 text-emerald-600" />}
          {grup.label}
        </p>
        <Kemajuan n={n} total={total} />
        <Button type="button" size="xs" variant="ghost" className="text-slate-600" onClick={() => onSemua(!lengkap)}>
          {lengkap ? "Kosongkan" : "Centang semua"}
        </Button>
      </div>
      <div className="grid gap-0.5 p-2">
        {grup.items.map((it) => (
          <BarisCentang
            key={it.linkId}
            id={idButir(prefix, it.linkId)}
            checked={!!answers[it.linkId]}
            onChange={(v) => onToggle(it.linkId, v)}
            invalid={tandaiKurang}
          >
            {it.text}
            {it.prefill && (
              <Badge className="ml-1.5 h-4 rounded px-1 align-middle text-[9px] font-medium text-slate-500 ring-1 ring-slate-200 ring-inset bg-white">
                dari e-resep
              </Badge>
            )}
          </BarisCentang>
        ))}
      </div>
    </fieldset>
  );
}
