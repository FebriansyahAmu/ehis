"use client";

import { useId, useMemo, useState } from "react";
import { ChevronRight, Crosshair, Search } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/ui/utils";
import { UNIT_CATEGORY_CFG, UNIT_CATEGORY_ORDER, type LayananUnit } from "../layanan/layananShared";
import { kelompokkanKolom, sembunyikan, tampilkanHanya, type KolomRuangan } from "./kolomRuangan";

interface Props<K extends KolomRuangan> {
  kolom: readonly K[];
  jumlah: ReadonlyMap<string, number>;
  satuan: string;
  tersembunyi: ReadonlySet<string>;
  onUbah: (tersembunyi: Set<string>) => void;
  className?: string;
}

const statusCentang = (tampil: number, total: number) => (tampil === 0 ? false : tampil === total ? true : ("indeterminate" as const));

function TombolFokus({ nama, onClick }: { nama: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      onClick={onClick}
      title={`Tampilkan hanya ${nama}`}
      aria-label={`Tampilkan hanya ${nama}`}
      className={cn(SENTUH, "text-slate-500 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 hover:text-emerald-700 pointer-coarse:opacity-100")}
    >
      <Crosshair aria-hidden="true" />
    </Button>
  );
}

export function PanelKolom<K extends KolomRuangan>({ kolom, jumlah, satuan, tersembunyi, onUbah, className }: Props<K>) {
  const id = useId();
  const [cari, setCari] = useState("");
  const [tertutup, setTertutup] = useState<ReadonlySet<string>>(new Set());
  const mencari = cari.trim() !== "";
  const kelompok = useMemo(() => kelompokkanKolom(kolom, cari), [kolom, cari]);
  const jenis = UNIT_CATEGORY_ORDER.map((category) => ({ category, kode: kolom.filter((k) => k.category === category).map((k) => k.kode) })).filter(
    ({ kode }) => kode.length > 0,
  );
  const tampil = kolom.filter((k) => !tersembunyi.has(k.kode)).length;

  const ubah = (kode: readonly string[], terlihat: boolean) => onUbah(sembunyikan(tersembunyi, kode, !terlihat));
  const fokus = (kode: readonly string[]) => onUbah(tampilkanHanya(kolom, kode));

  return (
    <section data-accent="emerald" aria-labelledby={`${id}-judul`} className={cn("flex min-h-0 flex-col overflow-hidden bg-white text-foreground", className)}>
      <header className="flex shrink-0 flex-col gap-2 border-b border-slate-100 p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 id={`${id}-judul`} className="m-xs font-semibold text-slate-900">
            Kolom ruangan
          </h3>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 m-mini font-semibold text-emerald-800 tabular-nums">
            {tampil}/{kolom.length}
            <span className="sr-only"> ruangan tampil</span>
          </span>
        </div>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-500" />
          <Input
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari unit atau ruangan"
            aria-label="Cari unit atau ruangan"
            className="h-8 rounded-lg border-0 bg-slate-100 pl-8 m-xs shadow-none focus-visible:bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button type="button" variant="outline" size="xs" onClick={() => onUbah(new Set())} disabled={tampil === kolom.length} className={cn(SENTUH, "m-mini shadow-none")}>
            Tampilkan semua
          </Button>
          {jenis.map(({ category, kode }) => {
            const { label, dot } = UNIT_CATEGORY_CFG[category];
            const lengkap = kode.every((k) => !tersembunyi.has(k));
            return (
              <Button
                key={category}
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={lengkap}
                onClick={() => ubah(kode, !lengkap)}
                className={cn(SENTUH, "m-mini", lengkap ? "bg-slate-100 text-slate-800 hover:bg-slate-200" : "text-slate-600")}
              >
                <span aria-hidden="true" className={cn("size-1.5 rounded-full", lengkap ? dot : "bg-slate-300")} />
                {label}
              </Button>
            );
          })}
        </div>
      </header>

      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
        {kelompok.length === 0 ? (
          <p className="px-3 py-8 text-center m-xs text-muted-foreground">Tidak ada unit atau ruangan yang cocok</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {kelompok.map(({ unitId, nama, jalur, isi }) => {
              const kode = isi.map((k) => k.kode);
              const terlihat = kode.filter((k) => !tersembunyi.has(k)).length;
              return (
                <Collapsible
                  key={unitId}
                  asChild
                  open={mencari || !tertutup.has(unitId)}
                  onOpenChange={(buka) => setTertutup(sembunyikan(tertutup, [unitId], !buka))}
                  disabled={mencari}
                >
                  <li>
                    <div className="group flex items-center gap-1.5 rounded-lg px-1.5 py-1 hover:bg-slate-50">
                      <Checkbox
                        checked={statusCentang(terlihat, kode.length)}
                        onCheckedChange={() => ubah(kode, terlihat !== kode.length)}
                        aria-label={`Tampilkan semua ruangan ${nama}`}
                      />
                      <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-1 rounded-md py-0.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring [&[data-state=open]>svg]:rotate-90">
                        <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-slate-500 transition-transform motion-reduce:transition-none" />
                        <span className="line-clamp-2 min-w-0 flex-1 m-xs font-semibold text-slate-800" title={jalur}>
                          {nama}
                        </span>
                      </CollapsibleTrigger>
                      <TombolFokus nama={nama} onClick={() => fokus(kode)} />
                      <span className="shrink-0 m-mini text-slate-600 tabular-nums">
                        {terlihat}/{kode.length}
                      </span>
                    </div>
                    <CollapsibleContent>
                      <ul className="flex flex-col pl-5">
                        {isi.map((k) => (
                          <BarisKolom
                            key={k.kode}
                            kolom={k}
                            jumlah={jumlah.get(k.kode) ?? 0}
                            satuan={satuan}
                            tampil={!tersembunyi.has(k.kode)}
                            onUbah={(terlihatKini) => ubah([k.kode], terlihatKini)}
                            onFokus={() => fokus([k.kode])}
                          />
                        ))}
                      </ul>
                    </CollapsibleContent>
                  </li>
                </Collapsible>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function BarisKolom({
  kolom, jumlah, satuan, tampil, onUbah, onFokus,
}: {
  kolom: KolomRuangan;
  jumlah: number;
  satuan: string;
  tampil: boolean;
  onUbah: (tampil: boolean) => void;
  onFokus: () => void;
}) {
  const id = useId();
  const kategori: LayananUnit["category"] = kolom.category;
  return (
    <li className="group flex items-center gap-1.5 rounded-lg px-1.5 py-1 hover:bg-slate-50">
      <Checkbox id={id} checked={tampil} onCheckedChange={(v) => onUbah(v === true)} />
      <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-0.5">
        <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", tampil ? UNIT_CATEGORY_CFG[kategori].dot : "bg-slate-300")} />
        <span className={cn("line-clamp-2 m-xs", tampil ? "text-slate-800" : "text-slate-500")} title={kolom.nama}>
          {kolom.nama}
        </span>
      </label>
      <TombolFokus nama={kolom.nama} onClick={onFokus} />
      <span
        title={`${jumlah} ${satuan}`}
        className={cn("min-w-6 shrink-0 rounded-md px-1 text-center m-mini font-semibold tabular-nums", jumlah > 0 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}
      >
        {jumlah}
        <span className="sr-only"> {satuan}</span>
      </span>
    </li>
  );
}
