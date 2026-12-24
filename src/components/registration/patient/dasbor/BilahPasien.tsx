"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { hrefPasien, jenisCari } from "@/components/registration/pasien-list/pasienListShared";
import { searchPatients, type PatientListItemDTO } from "@/lib/api/patients";
import type { PatientMaster } from "@/lib/data";
import { kunciAlamat } from "@/lib/tab-kerja/aturanTab";
import { useTabKerja } from "@/lib/tab-kerja/simpananTab";
import { cn } from "@/lib/ui/utils";
import { inisial, nadaGender } from "./dasborShared";

type Hasil = { q: string; items: PatientListItemDTO[]; galat?: boolean };

function CariPasien({ onPilih }: { onPilih: (dto: PatientListItemDTO) => void }) {
  const terbuka = useTabKerja().flatMap((t) => t.kunci);
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const kata = q.trim();
  const jenis = jenisCari(kata);
  const bisaCari = jenis === "nik" || jenis === "rm" || (jenis === "nama" && kata.length >= 2);
  const memuat = bisaCari && hasil?.q !== kata;
  const items = bisaCari && hasil?.q === kata ? hasil.items : [];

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
                    const sudah = terbuka.includes(kunciAlamat(hrefPasien(p.id)) ?? "");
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

export function BilahPasien({ pasien, onBuka }: { pasien: PatientMaster; onBuka: (dto: PatientListItemDTO) => void }) {
  return (
    <header className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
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
            <BreadcrumbPage className="truncate">{pasien.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <CariPasien onPilih={onBuka} />
    </header>
  );
}
