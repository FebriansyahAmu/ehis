"use client";

// Langkah "Periksa & terbitkan" — ringkasan SEP per kelompok (dl), dampak penerbitan, dan pratinjau
// payload V-Claim `t_sep` (Collapsible, bukan modal kedua di atas dialog) + tombol salin.

import { useState } from "react";
import { Braces, ChevronDown, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CopyButton } from "@/components/bpjs/shared/CopyButton";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { buildSepPreview } from "@/components/registration/patient/modals/daftar-kunjungan/sep/sepPayloadPreview";
import { cn } from "@/lib/ui/utils";
import type { SepDraft } from "../../sep/sepTypes";
import { Catatan } from "../../kecelakaan/kecelakaanShared";
import type { GrupPeriksa } from "./terbitSepTypes";

export function PeriksaSep({
  grup, draft, noSepLama, onUbah,
}: {
  grup: GrupPeriksa[];
  draft: SepDraft;
  /** SEP yang sudah ada di kunjungan (akan digantikan). */
  noSepLama?: string;
  onUbah: () => void;
}) {
  const [buka, setBuka] = useState(false);
  const json = buka ? JSON.stringify(buildSepPreview(draft), null, 2) : "";

  return (
    <div className="flex flex-col gap-3">
      {noSepLama && (
        <Catatan nada="amber" judul={`Menggantikan SEP ${noSepLama}`}>
          SEP lama digantikan SEP baru untuk kunjungan ini. Hanya ingin mengoreksi data SEP? Tutup dialog ini dan gunakan tab
          Update SEP.
        </Catatan>
      )}

      <div className="grid gap-3 @2xl:grid-cols-2">
        {grup.map((g) => (
          <section key={g.judul} aria-label={g.judul} className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
            <h4 className="text-[11px] font-medium text-slate-600">{g.judul}</h4>
            <dl className="mt-1.5 flex flex-col gap-1.5">
              {g.baris.map((r) => (
                <div key={r.label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-2 text-xs">
                  <dt className="text-muted-foreground">{r.label}</dt>
                  <dd className="text-slate-900 tabular-nums wrap-break-word">{r.nilai}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="xs" onClick={onUbah} className={SENTUH}>
          <Pencil aria-hidden="true" />
          Ubah data SEP
        </Button>
      </div>

      <Collapsible open={buka} onOpenChange={setBuka} className="rounded-lg ring-1 ring-slate-200 ring-inset">
        <CollapsibleTrigger asChild>
          <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "w-full justify-start rounded-lg px-3 text-slate-700")}>
            <Braces aria-hidden="true" />
            Pratinjau payload V-Claim (JSON)
            <ChevronDown aria-hidden="true" className={cn("ml-auto transition-transform motion-reduce:transition-none", buka && "rotate-180")} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="relative border-t border-slate-200">
            <div className="absolute top-2 right-2 rounded-md bg-white ring-1 ring-slate-200">
              <CopyButton value={json} label="payload SEP" />
            </div>
            <pre className="max-h-64 overflow-auto rounded-b-lg bg-slate-50 p-3 pr-12 text-[11px] leading-relaxed text-slate-800">
              <code>{json}</code>
            </pre>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
