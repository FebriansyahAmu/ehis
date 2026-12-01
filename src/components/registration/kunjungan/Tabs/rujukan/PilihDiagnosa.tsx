"use client";

// Pemilih diagnosa ICD-10 — combobox shadcn (Popover + Command/cmdk): ketik kode atau nama →
// cari ke master ICD (/api/v1/master/icd, debounce + abort), ↑↓ + Enter memilih, Esc menutup.
// Master tak terjangkau / kosong → katalog cadangan lokal (diberi tanda). `saran` = tombol kecil
// "pakai diagnosa ini" (mis. diagnosa utama rawat inap / diagnosa klinis kunjungan) agar petugas
// tak perlu mengetik ulang. Pengganti DiagnosaCombobox (dropdown buatan sendiri).

import { useEffect, useState } from "react";
import { CloudOff, Search, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { listIcd } from "@/lib/api/master/icd";
import { cn } from "@/lib/ui/utils";
import { ICD10_CATALOG, type IcdOption } from "./rujukanTypes";

export interface SaranDiagnosa {
  opsi: IcdOption;
  /** Asal saran, mis. "rawat inap" / "kunjungan ini". */
  sumber: string;
}

function filterLokal(q: string): IcdOption[] {
  const l = q.toLowerCase();
  return ICD10_CATALOG.filter((it) => it.code.toLowerCase().includes(l) || it.name.toLowerCase().includes(l)).slice(0, 8);
}

type Hasil = { q: string; items: IcdOption[]; lokal: boolean };

export function PilihDiagnosa({
  id,
  value,
  onChange,
  saran = [],
  invalid = false,
  describedBy,
}: {
  /** id tombol pemicu — sasaran <label htmlFor> dan fokus saat validasi gagal. */
  id?: string;
  value: IcdOption | null;
  onChange: (v: IcdOption | null) => void;
  saran?: SaranDiagnosa[];
  invalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const kata = q.trim();
  const cukup = kata.length >= 2;
  const memuat = cukup && hasil?.q !== kata;
  const items = cukup && hasil?.q === kata ? hasil.items : [];

  // setState hanya di callback async (bukan badan efek).
  useEffect(() => {
    if (kata.length < 2) return;
    const ac = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const { items: rows } = await listIcd({ jenis: "ICD-10", q: kata, status: "Aktif", limit: 20 }, ac.signal);
        const opts = rows.map((d) => ({ code: d.kode, name: d.nama }));
        if (opts.length > 0) setHasil({ q: kata, items: opts, lokal: false });
        else {
          const lokal = filterLokal(kata);
          setHasil({ q: kata, items: lokal, lokal: lokal.length > 0 });
        }
      } catch {
        if (!ac.signal.aborted) setHasil({ q: kata, items: filterLokal(kata), lokal: true });
      }
    }, 250);
    return () => {
      ac.abort();
      window.clearTimeout(t);
    };
  }, [kata]);

  const pilih = (opt: IcdOption) => {
    onChange(opt);
    setOpen(false);
    setQ("");
  };

  const saranTampil = saran.filter((s, i, all) => s.opsi.code !== value?.code && all.findIndex((x) => x.opsi.code === s.opsi.code) === i);

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <Popover
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (!o) setQ("");
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              id={id}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              className={cn(
                "flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-xs outline-none transition-colors",
                "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
                value ? "bg-emerald-50 text-emerald-950 ring-1 ring-emerald-200 hover:bg-emerald-100/70" : "bg-slate-100 text-muted-foreground hover:bg-slate-200/70",
                invalid && "bg-rose-50 ring-1 ring-rose-300",
              )}
            >
              {value ? (
                <>
                  <span className="shrink-0 font-semibold tabular-nums text-emerald-800">{value.code}</span>
                  <span className="min-w-0 flex-1 truncate">{value.name}</span>
                  <span className="shrink-0 text-[11px] text-emerald-700">Ganti</span>
                </>
              ) : (
                <>
                  <Search aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="truncate">Cari kode atau nama diagnosis ICD-10…</span>
                </>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={6} data-accent="emerald" className="z-60 w-(--radix-popover-trigger-width) min-w-72 p-0">
            <Command shouldFilter={false} label="Cari diagnosis ICD-10">
              <CommandInput value={q} onValueChange={setQ} placeholder="Ketik kode (mis. I10) atau nama…" className="text-base md:text-sm" />
              <CommandList className="max-h-64">
                {!cukup ? (
                  <p className="px-3 py-5 text-center text-xs text-muted-foreground">Ketik minimal 2 huruf atau angka</p>
                ) : memuat ? (
                  <p className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-muted-foreground">
                    <Spinner aria-hidden="true" className="size-3.5" />
                    Mencari di master ICD-10…
                  </p>
                ) : (
                  <>
                    <CommandEmpty className="px-3 py-5 text-center text-xs text-muted-foreground">
                      Tidak ditemukan untuk “{kata}”. Coba kode (mis. I10) atau potongan nama.
                    </CommandEmpty>
                    <CommandGroup>
                      {items.map((it) => (
                        <CommandItem key={it.code} value={it.code} onSelect={() => pilih(it)} className="gap-2.5 py-1.5 text-xs">
                          <span className="w-12 shrink-0 font-semibold tabular-nums text-emerald-800">{it.code}</span>
                          <span className="min-w-0 flex-1">{it.name}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </>
                )}
              </CommandList>
              {hasil?.lokal && cukup && !memuat && (
                <p className="flex items-center gap-1.5 border-t border-slate-100 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-900">
                  <CloudOff aria-hidden="true" className="size-3" />
                  Katalog cadangan — master ICD tidak terjangkau
                </p>
              )}
            </Command>
          </PopoverContent>
        </Popover>
        {value && (
          <Button type="button" variant="ghost" size="icon-xs" onClick={() => onChange(null)} aria-label={`Kosongkan diagnosa ${value.code}`}>
            <X aria-hidden="true" />
          </Button>
        )}
      </div>

      {saranTampil.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Sparkles aria-hidden="true" className="size-3" />
            Saran
          </span>
          {saranTampil.map((s) => (
            <Button
              key={`${s.sumber}-${s.opsi.code}`}
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => onChange(s.opsi)}
              className="max-w-full bg-slate-100 font-normal text-slate-700 hover:bg-emerald-50 hover:text-emerald-900"
            >
              <span className="font-semibold tabular-nums">{s.opsi.code}</span>
              <span className="truncate">· {s.sumber}</span>
              <span className="sr-only">: {s.opsi.name}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
