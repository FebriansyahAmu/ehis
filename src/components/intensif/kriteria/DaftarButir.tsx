import { useId } from "react";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { perKelompok, SYARAT_ARAH, type Arah } from "@/lib/intensif/kriteria/kriteria";
import type { ButirDinilai } from "@/lib/schemas/intensif/penilaian";
import { cn } from "@/lib/ui/utils";
import { JudulKelompok, NilaiButir, TAMPILAN_ARAH } from "./kriteriaUi";

export function DaftarButir({ arah, butir, onTandai }: { arah: Arah; butir: readonly ButirDinilai[]; onTandai: (butir: ButirDinilai, terpenuhi: boolean) => void }) {
  const id = useId();
  const { ikon: Ikon, judul, petak, nada } = TAMPILAN_ARAH[arah];
  return (
    <Card className={cn(KARTU, "min-w-0")}>
      <section aria-labelledby={id} className="flex flex-col">
        <header className="flex flex-wrap items-center gap-2 px-4 py-3">
          <span aria-hidden="true" className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", petak)}><Ikon className="size-3.5" /></span>
          <h3 id={id} className="text-sm font-semibold">{judul}</h3>
          <BadgeNada tone={nada}>{SYARAT_ARAH[arah]}</BadgeNada>
          <p className="w-full text-[11px]/relaxed text-muted-foreground">Yang sesuai data pasien sudah ditandai. Periksa setiap kriteria, lalu ubah tandanya bila keadaan pasien berbeda.</p>
        </header>
        {perKelompok(butir).map(({ kelompok, isi }) => (
          <div key={kelompok} role="group" aria-labelledby={`${id}-${kelompok}`} className="border-t border-slate-100 px-2 pt-3 pb-2">
            <div className="px-2"><JudulKelompok id={`${id}-${kelompok}`} kelompok={kelompok} /></div>
            <ul className="mt-1 flex flex-col gap-0.5">
              {isi.map((b) => (
                <li key={b.id}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-slate-50 has-data-[state=checked]:bg-emerald-50/70 motion-reduce:transition-none">
                    <Checkbox
                      checked={b.terpenuhi}
                      onCheckedChange={(nilai) => onTandai(b, nilai === true)}
                      aria-labelledby={`${id}-${b.id}-teks`}
                      aria-describedby={`${id}-${b.id}-nilai`}
                      className="mt-0.5 bg-white"
                    />
                    <span className="min-w-0 flex-1">
                      <span id={`${id}-${b.id}-teks`} className="block text-xs/relaxed font-medium text-slate-900">{b.teks}</span>
                      <NilaiButir id={`${id}-${b.id}-nilai`} butir={b} />
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </Card>
  );
}
