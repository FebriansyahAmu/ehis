"use client";

import { useId, useMemo, useState } from "react";
import { X } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Medan } from "@/components/shared/Medan";
import { PilihDaftar } from "@/components/shared/PilihDaftar";
import { useObatTersedia } from "@/components/shared/resep/useObatTersedia";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { kenaliAlergen, susunKamus } from "@/lib/alergi/kenaliAlergen";
import type { ObatTersediaDTO } from "@/lib/api/master/obatTersedia";

const SARAN_MAKS = 8;
const HURUF_DIKENALI = 3;

const namaLengkap = ({ namaGenerik, kekuatan }: ObatTersediaDTO): string => [namaGenerik, kekuatan].filter(Boolean).join(" ");

function cariObat(obatList: readonly ObatTersediaDTO[], teks: string): ObatTersediaDTO[] {
  const cari = teks.trim().toLowerCase();
  if (!cari) return [];
  return obatList.filter((o) => [o.namaGenerik, o.namaDagang, o.kode].some((n) => n.toLowerCase().includes(cari))).slice(0, SARAN_MAKS);
}

export default function ObatAllergenInput({ value, zatAktif, onChange }: {
  value: string;
  zatAktif: readonly string[];
  onChange: (allergen: string, zatAktif: string[]) => void;
}) {
  const id = useId();
  const { obat: obatList, adaData, galat, muat } = useObatTersedia();
  const [buka, setBuka] = useState(false);
  const saran = buka ? cariObat(obatList, value) : [];
  const kamus = useMemo(
    () => susunKamus(obatList.map((o) => ({
      generik: o.namaGenerik, dagang: o.namaDagang, zat: o.bza.map(({ kode, display }) => ({ kode, nama: display })),
    }))),
    [obatList],
  );
  const pilihanZat = useMemo(
    () => [...new Map(obatList.flatMap((o) => o.bza.map((z) => [z.kode, { id: z.kode, nama: z.display || z.kode }] as const))).values()]
      .sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    [obatList],
  );
  const { namaZat, dikenali } = kenaliAlergen(value, zatAktif, kamus);
  const perluZat = obatList.length > 0 && value.trim().length >= HURUF_DIKENALI && !dikenali;

  return (
    <div className="space-y-1.5" data-accent="emerald">
      <Command
        shouldFilter={false}
        label="Nama obat"
        className="relative h-auto overflow-visible bg-transparent"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setBuka(false);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || saran.length === 0) return;
          e.stopPropagation();
          setBuka(false);
        }}
      >
        <div className="rounded-md border border-slate-200 bg-slate-50 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-600/20 [&_[data-slot=command-input-wrapper]]:h-8 [&_[data-slot=command-input-wrapper]]:border-0 [&_[data-slot=command-input-wrapper]]:px-2.5">
          <CommandInput
            value={value}
            placeholder="Nama obat atau merek"
            className="h-8 text-xs"
            onValueChange={(teks) => {
              onChange(teks, []);
              setBuka(true);
            }}
          />
        </div>
        <CommandList
          hidden={saran.length === 0}
          className="absolute top-full right-0 left-0 z-30 mt-1 max-h-60 rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {saran.map((o) => (
            <CommandItem
              key={o.id}
              value={o.id}
              className="text-xs"
              onMouseDown={(e) => e.preventDefault()}
              onSelect={() => {
                onChange(namaLengkap(o), o.bza.map((z) => z.kode));
                setBuka(false);
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-900">{namaLengkap(o)}</span>
                <span className="block truncate text-[11px] text-slate-600">
                  {[o.namaDagang, o.bza.map((z) => z.display).filter(Boolean).join(", ")].filter(Boolean).join(". ")}
                </span>
              </span>
            </CommandItem>
          ))}
        </CommandList>
      </Command>

      <GalatMuatan sebutan="Daftar obat untuk mengenali zat aktif" adaData={adaData} galat={galat} onUlang={() => void muat()} />

      {perluZat && (
        <div className="rounded-lg bg-amber-50 p-2.5">
          <Medan id={`${id}-zat`} label="Zat aktifnya" ket="Nama ini belum ada di Master Obat. Pilih zat aktifnya supaya obat sejenis ikut diperingatkan.">
            {(atribut) => (
              <PilihDaftar
                atribut={atribut}
                opsi={pilihanZat}
                nilai={null}
                onPilih={(kode) => onChange(value, [kode])}
                placeholder="Pilih zat aktif"
                kosong="Belum ada zat aktif di Master Obat"
              />
            )}
          </Medan>
        </div>
      )}

      {namaZat.length > 0 && value.trim() !== "" && (
        <p className="flex flex-wrap items-center gap-1 text-[11px] text-slate-700">
          Zat aktif:
          {namaZat.map((nama) => <Badge key={nama} variant="secondary" className="rounded-md px-1.5 text-[11px] font-medium">{nama}</Badge>)}
          {zatAktif.length > 0 && (
            <Button type="button" variant="ghost" size="icon-xs" aria-label="Hapus zat aktif" onClick={() => onChange(value, [])}>
              <X aria-hidden="true" />
            </Button>
          )}
        </p>
      )}
    </div>
  );
}
