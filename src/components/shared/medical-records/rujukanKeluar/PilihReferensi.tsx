"use client";

// Combobox referensi (faskes / poli) — shadcn Popover + Command. Daftar dimuat saat dibuka & saat
// mengetik (debounce + batal permintaan lama). `bebas` = boleh memakai teks ketikan sendiri (surat RS
// non-JKN: faskes di luar referensi BPJS). ↑↓ + Enter memilih, Esc menutup.

import { useEffect, useState } from "react";
import { Check, ChevronsUpDown, PenLine, Search } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";
import type { KodeNama } from "./rujukanKeluarShared";

type Hasil = { kunci: string; items: KodeNama[]; galat: boolean };

export function PilihReferensi({
  id,
  value,
  onChange,
  muat,
  kunciMuat = "",
  bebas = false,
  placeholder,
  cariPlaceholder,
  invalid = false,
  describedBy,
  disabled = false,
}: {
  id: string;
  value: KodeNama | null;
  onChange: (v: KodeNama | null) => void;
  /** Ambil daftar untuk kata kunci (kosong = daftar awal). */
  muat: (q: string, signal: AbortSignal) => Promise<KodeNama[]>;
  /** Berubah → daftar dimuat ulang (mis. FKRTL ↔ FKTP). */
  kunciMuat?: string;
  bebas?: boolean;
  placeholder: string;
  cariPlaceholder: string;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const kata = q.trim();
  const kunci = `${kunciMuat}|${kata}`;
  const memuat = open && hasil?.kunci !== kunci;
  const items = hasil?.kunci === kunci ? hasil.items : [];

  useEffect(() => {
    if (!open) return;
    const ac = new AbortController();
    const t = window.setTimeout(() => {
      muat(kata, ac.signal)
        .then((rows) => setHasil({ kunci, items: rows, galat: false }))
        .catch(() => {
          if (!ac.signal.aborted) setHasil({ kunci, items: [], galat: true });
        });
    }, kata ? 220 : 0);
    return () => {
      ac.abort();
      window.clearTimeout(t);
    };
  }, [open, kata, kunci, muat]);

  const pilih = (v: KodeNama) => {
    onChange(v);
    setOpen(false);
    setQ("");
  };
  const pakaiKetikan = bebas && kata.length >= 3 && !items.some((i) => i.nama.toLowerCase() === kata.toLowerCase());

  return (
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
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(
            "flex h-8 w-full min-w-0 items-center gap-2 rounded-md border bg-white px-2.5 text-left text-xs outline-none transition-colors",
            "focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60",
            value ? "border-slate-300 text-slate-900 hover:bg-slate-50" : "border-slate-200 text-slate-500 hover:bg-slate-50",
            invalid && "border-rose-300 bg-rose-50/60",
          )}
        >
          {value ? (
            <>
              {value.kode && <span className="shrink-0 font-semibold tabular-nums text-sky-800">{value.kode}</span>}
              <span className="min-w-0 flex-1 truncate">{value.nama || value.kode}</span>
            </>
          ) : (
            <>
              <Search aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{placeholder}</span>
            </>
          )}
          <ChevronsUpDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} data-accent="sky" className="z-60 w-(--radix-popover-trigger-width) min-w-72 p-0">
        <Command shouldFilter={false} label={placeholder}>
          <CommandInput value={q} onValueChange={setQ} placeholder={cariPlaceholder} className="text-base md:text-sm" />
          <CommandList className="max-h-64">
            {memuat ? (
              <p className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-slate-500">
                <Spinner aria-hidden="true" className="size-3.5" /> Memuat referensi…
              </p>
            ) : (
              <>
                {hasil?.galat && (
                  <p className="px-3 pt-3 text-xs text-rose-700">Referensi gagal dimuat. Tutup lalu buka lagi untuk mencoba ulang.</p>
                )}
                {!pakaiKetikan && (
                  <CommandEmpty className="px-3 py-5 text-center text-xs text-slate-500">
                    {kata ? `Tidak ditemukan untuk “${kata}”.` : "Belum ada data."}
                    {bebas && kata.length < 3 && " Ketik minimal 3 huruf untuk memakai nama sendiri."}
                  </CommandEmpty>
                )}
                <CommandGroup>
                  {items.map((it) => {
                    const aktif = value?.kode === it.kode && value?.nama === it.nama;
                    return (
                      <CommandItem key={`${it.kode}|${it.nama}`} value={`${it.kode}|${it.nama}`} onSelect={() => pilih(it)} className="gap-2.5 py-1.5 text-xs">
                        <span className="w-16 shrink-0 font-semibold tabular-nums text-sky-800">{it.kode || "—"}</span>
                        <span className="min-w-0 flex-1">{it.nama}</span>
                        {aktif && <Check aria-hidden="true" className="size-3.5 text-sky-700" />}
                      </CommandItem>
                    );
                  })}
                  {pakaiKetikan && (
                    <CommandItem value={`ketik|${kata}`} onSelect={() => pilih({ kode: "", nama: kata })} className="gap-2.5 py-1.5 text-xs">
                      <PenLine aria-hidden="true" className="size-3.5 text-slate-500" />
                      <span className="min-w-0 flex-1">
                        Pakai “<span className="font-semibold">{kata}</span>”
                        <span className="ml-1 text-slate-500">(di luar referensi)</span>
                      </span>
                    </CommandItem>
                  )}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
