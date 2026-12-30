import { useId, type ReactNode } from "react";
import { BedDouble, LayoutGrid } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { KelasRawat } from "@/lib/ruangan/jenisRuangan";
import type { HitunganBed } from "@/lib/ruangan/okupansi";
import { SEMUA } from "@/lib/ruangan/petaBed";
import { cn } from "@/lib/ui/utils";
import { IkonKelas } from "./KelasChip";
import { KomposisiBar, LegendaBed } from "./KomposisiBar";

export interface KelompokBed {
  kunci: string;
  label: string;
  kelas: KelasRawat;
  hitungan: HitunganBed;
}

function UbinKelompok({ kelompok: { label, kelas, hitungan }, onBuka }: { kelompok: KelompokBed; onBuka: () => void }) {
  const { available, occupied, reserved, active } = hitungan;
  return (
    <button
      type="button"
      onClick={onBuka}
      className="flex h-full w-full flex-col gap-2 px-3.5 py-3 text-left transition-colors outline-none hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <span className="flex w-full min-w-0 items-center gap-2">
        <IkonKelas kelas={kelas} />
        <span className="truncate text-xs font-semibold text-slate-800">{label}</span>
        <span className="sr-only">, buka peta</span>
      </span>
      <span className="flex items-baseline gap-1">
        <span className={cn("text-lg leading-none font-semibold tabular-nums", available === 0 ? "text-slate-500" : "text-slate-900")}>{available}</span>
        <span className="text-[11px] text-muted-foreground">tersedia</span>
      </span>
      <KomposisiBar hitungan={hitungan} tebal="h-1.5" />
      <span className="text-[11px] text-muted-foreground tabular-nums">
        {occupied}/{active} terisi{reserved > 0 && <> · <span className="text-amber-700">{reserved} dipesan</span></>}
      </span>
    </button>
  );
}

export function PanelBed({ judul, ket, kosong, hitungan, kelompok, onBuka }: {
  judul: string;
  ket: ReactNode;
  kosong: string;
  hitungan: HitunganBed;
  kelompok: readonly KelompokBed[];
  onBuka: (kelompok: string) => void;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-xl bg-white shadow-xs">
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <BedDouble className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 id={id} className="text-sm font-semibold text-slate-900">{judul}</h2>
          <p className="text-xs text-muted-foreground tabular-nums">
            {ket} · <span className="font-medium text-emerald-700">{hitungan.available} tersedia</span>
          </p>
        </div>
        <Button type="button" size="xs" onClick={() => onBuka(SEMUA)} className={SENTUH}>
          <LayoutGrid aria-hidden="true" />
          Peta tempat tidur
        </Button>
      </header>

      {hitungan.total === 0 ? (
        <p className="px-4 pb-4 text-xs text-muted-foreground">{kosong}</p>
      ) : (
        <>
          <div className="px-4">
            <KomposisiBar hitungan={hitungan} />
            <LegendaBed hitungan={hitungan} className="mt-2" />
          </div>
          <ul className="mt-3 -mr-px -mb-px grid grid-cols-[repeat(auto-fill,minmax(min(100%,9.5rem),1fr))] border-t border-slate-100">
            {kelompok.map((k) => (
              <li key={k.kunci} className="min-w-0 border-r border-b border-slate-100">
                <UbinKelompok kelompok={k} onBuka={() => onBuka(k.kunci)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
