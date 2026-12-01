"use client";

// DPJP pelayanan SEP rawat jalan (`dpjpLayan` = KODE DPJP BPJS, bukan id dokter RS) — combobox
// shadcn (Popover + Command) dari GET /bpjs/dpjp-tersedia (dokter RS + kode hasil Mapping Hub DPJP
// BPJS). Dokter yang belum dipetakan tampil nonaktif dengan alasannya (tak bisa dipakai di SEP).
// Daftar dimuat sekali per sesi lewat useDpjpBpjs (dipakai juga untuk nama di daftar perubahan).

import { useEffect, useState } from "react";
import { Check, ChevronsUpDown, CloudOff, Stethoscope } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { listDpjpTersediaLoket } from "@/lib/api/master/dpjpTersedia";
import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import { cn } from "@/lib/ui/utils";

let cache: Promise<DpjpTersediaDTO[]> | null = null;

/** Daftar dokter + kode DPJP BPJS (null = gagal dimuat → isian tetap menampilkan kode tersimpan). */
export function useDpjpBpjs(): { daftar: DpjpTersediaDTO[] | null; galat: boolean } {
  const [daftar, setDaftar] = useState<DpjpTersediaDTO[] | null>(null);
  const [galat, setGalat] = useState(false);
  useEffect(() => {
    let batal = false;
    cache ??= listDpjpTersediaLoket().catch((e: unknown) => {
      cache = null;
      throw e;
    });
    cache
      .then((d) => {
        if (!batal) setDaftar(d);
      })
      .catch(() => {
        if (!batal) setGalat(true);
      });
    return () => {
      batal = true;
    };
  }, []);
  return { daftar, galat };
}

export function namaDpjp(daftar: DpjpTersediaDTO[] | null, kode: string): string {
  const d = daftar?.find((x) => x.kodeBpjs === kode);
  return d ? `${d.nama} (${kode})` : `Kode DPJP ${kode}`;
}

export function PilihDpjp({
  id, value, onChange, daftar, galatMuat, invalid, describedBy,
}: {
  id: string;
  value: string;
  onChange: (kode: string) => void;
  daftar: DpjpTersediaDTO[] | null;
  galatMuat: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [buka, setBuka] = useState(false);
  const terpilih = value ? daftar?.find((d) => d.kodeBpjs === value) : undefined;
  const ada = (daftar ?? []).filter((d) => d.kodeBpjs);
  const belum = (daftar ?? []).filter((d) => !d.kodeBpjs);

  return (
    <Popover open={buka} onOpenChange={setBuka}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            "flex h-9 w-full min-w-0 items-center gap-2 rounded-lg bg-slate-100 px-2.5 text-left text-sm outline-none transition-colors hover:bg-slate-200/70",
            "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60",
            invalid && "bg-rose-50 ring-1 ring-rose-300",
          )}
        >
          <Stethoscope aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" />
          <span className={cn("min-w-0 flex-1 truncate", !value && "text-muted-foreground")}>
            {terpilih ? terpilih.nama : value ? `Kode DPJP ${value}` : "Pilih DPJP pelayanan…"}
          </span>
          {value && <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">{value}</span>}
          <ChevronsUpDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} data-accent="emerald" className="z-60 w-(--radix-popover-trigger-width) min-w-72 p-0">
        <Command label="Pilih DPJP pelayanan">
          <CommandInput placeholder="Ketik nama dokter atau kode DPJP…" className="text-base md:text-sm" />
          <CommandList className="max-h-64">
            {galatMuat ? (
              <p className="flex items-center justify-center gap-1.5 px-3 py-5 text-xs text-amber-900">
                <CloudOff aria-hidden="true" className="size-3.5" />
                Daftar DPJP gagal dimuat — kode tersimpan tetap dipakai.
              </p>
            ) : daftar === null ? (
              <p className="px-3 py-5 text-center text-xs text-muted-foreground">Memuat daftar DPJP…</p>
            ) : (
              <>
                <CommandEmpty className="px-3 py-5 text-center text-xs text-muted-foreground">Dokter tidak ditemukan.</CommandEmpty>
                <CommandGroup heading="Terpetakan ke BPJS">
                  {ada.map((d) => (
                    <CommandItem
                      key={d.dokterId}
                      value={`${d.nama} ${d.kodeBpjs}`}
                      onSelect={() => {
                        onChange(d.kodeBpjs ?? "");
                        setBuka(false);
                      }}
                      className="gap-2 py-1.5 text-xs"
                    >
                      <Check aria-hidden="true" className={cn("size-3.5 text-emerald-700", d.kodeBpjs === value ? "opacity-100" : "opacity-0")} />
                      <span className="min-w-0 flex-1 truncate">{d.nama}</span>
                      <span className="shrink-0 text-slate-500 tabular-nums">{d.kodeBpjs}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
                {belum.length > 0 && (
                  <CommandGroup heading="Belum dipetakan (atur di Mapping Hub › DPJP BPJS)">
                    {belum.map((d) => (
                      <CommandItem key={d.dokterId} value={d.nama} disabled className="gap-2 py-1.5 text-xs">
                        <span aria-hidden="true" className="size-3.5" />
                        <span className="min-w-0 flex-1 truncate">{d.nama}</span>
                        <span className="shrink-0 text-[11px]">tanpa kode</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
