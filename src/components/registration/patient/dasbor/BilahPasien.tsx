"use client";

// Bilah atas dasbor pasien: breadcrumb + tab pasien yang sedang dibuka (loket sering melayani
// beberapa pasien bergantian) + "Buka pasien lain" (Popover + Command, cari di SERVER: nama
// mengandung · No. RM / NIK persis — bukan data contoh di browser).
// Tab = tablist ARIA (panah kiri/kanan berpindah, Delete menutup); tombol tutup terpisah dari tab.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { jenisCari } from "@/components/registration/pasien-list/pasienListShared";
import { searchPatients, type PatientListItemDTO } from "@/lib/api/patients";
import type { PatientMaster } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { idTabPasien, inisial, kunjunganAktif, nadaGender } from "./dasborShared";

type Hasil = { q: string; items: PatientListItemDTO[]; galat?: boolean };

function CariPasien({ terbuka, onPilih }: { terbuka: readonly string[]; onPilih: (dto: PatientListItemDTO) => void }) {
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const kata = q.trim();
  const jenis = jenisCari(kata);
  const bisaCari = jenis === "nik" || jenis === "rm" || (jenis === "nama" && kata.length >= 2);
  const memuat = bisaCari && hasil?.q !== kata;
  const items = bisaCari && hasil?.q === kata ? hasil.items : [];

  // Debounce 300 ms; setState hanya di callback async (bukan badan efek).
  useEffect(() => {
    if (!bisaCari) return;
    const ac = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const by = jenis === "nik" ? "nik" : jenis === "rm" ? "rm" : "nama";
        const r = await searchPatients({ q: kata, by, limit: 8 }, ac.signal);
        setHasil({ q: kata, items: r.items });
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError")) setHasil({ q: kata, items: [], galat: true });
      }
    }, 300);
    return () => {
      ac.abort();
      window.clearTimeout(t);
    };
  }, [kata, jenis, bisaCari]);

  const petunjuk =
    jenis === "kosong" ? "Ketik nama, No. RM, atau NIK 16 digit."
    : jenis === "angka" ? "Lanjutkan mengetik — No. RM minimal 8 digit, NIK 16 digit."
    : jenis === "nama" && kata.length < 2 ? "Ketik minimal 2 huruf."
    : null;

  return (
    <Popover open={buka} onOpenChange={(o) => { setBuka(o); if (!o) setQ(""); }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "shrink-0 text-emerald-800 hover:bg-emerald-50")}>
          <Plus aria-hidden="true" />
          Buka pasien lain
        </Button>
      </PopoverTrigger>
      <PopoverContent data-accent="emerald" align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder="Nama, No. RM, atau NIK…" className="text-base md:text-sm" />
          <CommandList className="max-h-72">
            {petunjuk ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">{petunjuk}</p>
            ) : memuat ? (
              <div aria-busy="true" aria-label="Mencari pasien" className="flex flex-col gap-1.5 p-2">
                <Skeleton className="h-9 rounded-md" />
                <Skeleton className="h-9 rounded-md" />
              </div>
            ) : hasil?.galat ? (
              <p className="px-3 py-4 text-center text-xs text-rose-700">Pencarian gagal — periksa koneksi lalu coba lagi.</p>
            ) : (
              <>
                <CommandEmpty className="py-4 text-xs">Pasien tidak ditemukan.</CommandEmpty>
                <CommandGroup heading="Hasil">
                  {items.map((p) => {
                    const sudah = terbuka.includes(p.id);
                    return (
                      <CommandItem
                        key={p.id}
                        value={p.id}
                        onSelect={() => {
                          onPilih(p);
                          setBuka(false);
                          setQ("");
                        }}
                        className="gap-2.5"
                      >
                        <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold", nadaGender(p.gender))}>
                          {inisial(p.nama)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium text-slate-900">{p.nama}</span>
                          <span className="block text-[11px] text-muted-foreground tabular-nums">
                            {p.noRm}
                            {p.umur !== null && ` · ${p.umur} th`}
                          </span>
                        </span>
                        {sudah && <span className="text-[11px] text-emerald-800">Terbuka</span>}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function BilahPasien({
  tabs, aktifId, onPilih, onTutup, onBuka,
}: {
  tabs: readonly PatientMaster[];
  aktifId: string;
  onPilih: (id: string) => void;
  onTutup: (id: string) => void;
  onBuka: (dto: PatientListItemDTO) => void;
}) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const aktif = tabs.find((t) => t.id === aktifId) ?? tabs[0];

  const geser = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    else if (e.key === "Delete" && tabs.length > 1) {
      e.preventDefault();
      onTutup(tabs[i].id);
      return;
    }
    if (n < 0) return;
    e.preventDefault();
    onPilih(tabs[n].id);
    refs.current.get(tabs[n].id)?.focus();
  };

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white">
      <div className="flex items-center gap-2 px-4 pt-2.5 sm:px-6">
        <Breadcrumb className="min-w-0 flex-1">
          <BreadcrumbList className="flex-nowrap text-xs">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/ehis-registration">Beranda</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/ehis-registration/pasien">Pasien</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate">{aktif?.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Button asChild variant="ghost" size="xs" className={cn(SENTUH, "shrink-0 text-slate-600")}>
          <Link href="/ehis-registration/pasien">
            <X aria-hidden="true" />
            Tutup
          </Link>
        </Button>
      </div>

      <div className="flex items-end gap-1 overflow-x-auto px-4 pt-2 [scrollbar-width:thin] sm:px-6">
        <div role="tablist" aria-label="Pasien yang dibuka" className="flex items-end gap-1">
          {tabs.map((t, i) => {
            const pilih = t.id === aktifId;
            const dirawat = !!kunjunganAktif(t);
            return (
              <div
                key={t.id}
                className={cn(
                  "group relative flex shrink-0 items-center rounded-t-lg border border-b-0 transition-colors",
                  pilih ? "border-slate-200 bg-slate-50" : "border-transparent hover:bg-slate-50",
                )}
              >
                <button
                  ref={(el) => {
                    if (el) refs.current.set(t.id, el);
                    else refs.current.delete(t.id);
                  }}
                  type="button"
                  id={idTabPasien(t.id)}
                  role="tab"
                  aria-selected={pilih}
                  tabIndex={pilih ? 0 : -1}
                  aria-keyshortcuts={tabs.length > 1 ? "Delete" : undefined}
                  onClick={() => onPilih(t.id)}
                  onKeyDown={(e) => geser(e, i)}
                  className={cn(
                    "flex items-center gap-2 rounded-t-lg py-1.5 pr-2 pl-2.5 text-left outline-none",
                    "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-inset",
                  )}
                >
                  <span aria-hidden="true" className={cn("grid size-6 place-items-center rounded-full text-[10px] font-semibold", nadaGender(t.gender))}>
                    {inisial(t.name)}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block max-w-36 truncate text-xs font-medium", pilih ? "text-slate-900" : "text-slate-600")}>{t.name}</span>
                    <span className="block text-[11px] text-muted-foreground tabular-nums">{t.noRM}</span>
                  </span>
                  {dirawat && (
                    <>
                      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <span className="sr-only"> (sedang dilayani)</span>
                    </>
                  )}
                </button>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => onTutup(t.id)}
                    aria-label={`Tutup tab ${t.name}`}
                    className="mr-1 grid size-5 place-items-center rounded text-slate-400 opacity-60 transition hover:bg-slate-200 hover:text-slate-700 hover:opacity-100 focus-visible:opacity-100"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                )}
                {pilih && <span aria-hidden="true" className="absolute inset-x-2 -bottom-px border-b-2 border-emerald-600" />}
              </div>
            );
          })}
        </div>
        <div className="pb-1.5 pl-1">
          <CariPasien terbuka={tabs.map((t) => t.id)} onPilih={onBuka} />
        </div>
      </div>
    </header>
  );
}
