"use client";

// Cari & tambah kode (C-A19) — iDRG: C-M28 search_diagnosis_inagrouper / C-M29 search_procedures_inagrouper;
// INA-CBG: search_diagnosis / search_procedures (ICD-10 2010 · ICD-9-CM 2010).
// Combobox shadcn (Popover + Command/cmdk) — pola sama dengan PilihDiagnosa registrasi:
// • Ketik kode atau nama → cari (debounce + abort), ↑↓ + Enter memilih, Esc menutup & fokus kembali ke pemicu
//   → Enter lagi untuk kode berikutnya (koding cepat tanpa tetikus).
// • Diagnosa yang sudah ada ditandai & tak bisa ditambah dua kali; prosedur boleh berulang (setting berbeda).
// • Kode IM yang tidak dikenal INA-CBG diberi tanda — perlu koding ulang sesudah import (E2101).
// • Dibuka dari saran RME tanpa padanan IM → kata cari terisi kode WHO (`qAwal`), komponen dipasang ulang
//   lewat `key` (tanpa setState di efek).
// • `pemicu` = tombol ringkas (mis. "Cari kode lain" untuk mengganti kode IM di koding INA-CBG).
// Komponen shadcn: Popover · Command · Button · Spinner.

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { cariReferensiKode } from "@/lib/api/eklaim/klaim";
import type { ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { pesanGalat } from "../shared/klaimUi";
import { LABEL_JENIS, type BarisKode, type JenisKode, type SistemKoding } from "./kodingDraft";

type Hasil = { q: string; items: ReferensiKodeDTO[]; galat: string | null };

export default function CariKode({
  id,
  sistem = "idrg",
  jenis,
  daftar,
  qAwal = "",
  bukaAwal = false,
  sumberKlinis = null,
  nonaktif = false,
  pemicu,
  onPilih,
}: {
  id: string;
  sistem?: SistemKoding;
  jenis: JenisKode;
  /** Baris draf jenis ini — untuk menandai kode yang sudah ada. */
  daftar: BarisKode[];
  qAwal?: string;
  bukaAwal?: boolean;
  /** Kode RME asal bila dibuka dari saran (ikut tersimpan sebagai sumber klinis). */
  sumberKlinis?: string | null;
  nonaktif?: boolean;
  /** Label tombol ringkas sebagai pengganti bidang cari lebar. */
  pemicu?: string;
  onPilih: (r: ReferensiKodeDTO, sumberKlinis: string | null) => void;
}) {
  const [open, setOpen] = useState(bukaAwal);
  const [q, setQ] = useState(qAwal);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const kata = q.trim();
  const cukup = kata.length >= 2;
  const memuat = cukup && hasil?.q !== kata;
  const items = cukup && hasil?.q === kata ? hasil.items : [];
  const galat = cukup && hasil?.q === kata ? hasil.galat : null;
  const label = LABEL_JENIS[sistem][jenis];

  // setState hanya di callback async (bukan badan efek).
  useEffect(() => {
    if (kata.length < 2 || !open) return;
    const ac = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const rows = await cariReferensiKode({ sistem, jenis, q: kata }, ac.signal);
        if (!ac.signal.aborted) setHasil({ q: kata, items: rows, galat: null });
      } catch (e) {
        if (!ac.signal.aborted) setHasil({ q: kata, items: [], galat: pesanGalat(e) });
      }
    }, 200);
    return () => {
      ac.abort();
      window.clearTimeout(t);
    };
  }, [kata, sistem, jenis, open]);

  const pilih = (r: ReferensiKodeDTO) => {
    onPilih(r, sumberKlinis);
    setOpen(false);
    setQ("");
  };

  const jumlahAda = (kode: string) => daftar.filter((b) => b.kode === kode).length;

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        if (nonaktif && o) return;
        setOpen(o);
        if (!o) setQ("");
      }}
    >
      <PopoverTrigger asChild>
        {pemicu ? (
          <Button
            type="button"
            id={id}
            variant="ghost"
            size="xs"
            aria-disabled={nonaktif || undefined}
            className="text-teal-800 hover:bg-teal-100/60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-expanded:bg-teal-100/60"
          >
            <Search aria-hidden="true" />
            {pemicu}
          </Button>
        ) : (
          <button
            type="button"
            id={id}
            aria-disabled={nonaktif || undefined}
            className={cn(
              "flex h-8 w-full min-w-0 items-center gap-2 rounded-lg bg-slate-100 px-2.5 text-left text-xs text-muted-foreground outline-none transition-colors",
              "hover:bg-teal-50 hover:text-teal-900 focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1",
              "aria-expanded:bg-teal-50 aria-expanded:text-teal-900 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:bg-slate-100",
            )}
          >
            <Plus aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="min-w-0 flex-1 truncate">
              Tambah {label.tunggal}
              <span className="text-muted-foreground"> — cari kode atau nama {label.sistem}</span>
            </span>
            <Search aria-hidden="true" className="size-3.5 shrink-0 opacity-60" />
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        data-accent="teal"
        className={cn("min-w-[min(22rem,calc(100vw-2rem))] p-0", pemicu ? "w-[min(26rem,calc(100vw-2rem))]" : "w-(--radix-popover-trigger-width)")}
      >
        <Command shouldFilter={false} label={`Cari ${label.tunggal} ${label.sistem}`}>
          <CommandInput
            value={q}
            onValueChange={setQ}
            placeholder={jenis === "dx" ? "Kode (mis. I21) atau nama diagnosa…" : "Kode (mis. 37.22) atau nama prosedur…"}
            className="text-base md:text-sm"
          />
          <CommandList className="max-h-72">
            {!cukup ? (
              <p className="px-3 py-5 text-center text-xs text-muted-foreground">Ketik minimal 2 huruf atau angka</p>
            ) : memuat ? (
              <p className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-muted-foreground">
                <Spinner aria-hidden="true" className="size-3.5" />
                Mencari di {label.sistem}…
              </p>
            ) : galat ? (
              <p className="px-3 py-5 text-center text-xs text-rose-800">Pencarian gagal: {galat}</p>
            ) : (
              <>
                <CommandEmpty className="px-3 py-5 text-center text-xs text-muted-foreground">
                  Tidak ditemukan untuk “{kata}”. Coba kode atau potongan nama lain.
                </CommandEmpty>
                <CommandGroup heading={`${label.sistem} · ${items.length} hasil`}>
                  {items.map((r) => {
                    const ada = jumlahAda(r.kode);
                    const terkunci = jenis === "dx" && ada > 0;
                    return (
                      <CommandItem
                        key={r.kode}
                        value={r.kode}
                        disabled={terkunci}
                        onSelect={() => pilih(r)}
                        className="items-start gap-2.5 py-1.5 text-xs data-[disabled=true]:opacity-60"
                      >
                        <span className="w-12 shrink-0 pt-px font-semibold text-teal-800 tabular-nums">{r.kode}</span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span>{r.deskripsi}</span>
                          {!r.berlakuInacbg && (
                            <span className="flex items-center gap-1 text-[11px] text-amber-800">
                              <AlertTriangle aria-hidden="true" className="size-3" />
                              Tidak berlaku di INA-CBG — dikoding ulang sesudah import
                            </span>
                          )}
                        </span>
                        {ada > 0 && (
                          <span className="flex shrink-0 items-center gap-1 pt-px text-[11px] text-emerald-800">
                            <Check aria-hidden="true" className="size-3" />
                            {terkunci ? "Sudah ada" : `Setting ke-${ada + 1}`}
                          </span>
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            )}
          </CommandList>
          {sumberKlinis && (
            <p className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] text-muted-foreground">
              {sistem === "inacbg" ? "Pengganti kode IM" : "Padanan IM untuk kode RME"}{" "}
              <span className="font-medium text-foreground tabular-nums">{sumberKlinis}</span>
            </p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
