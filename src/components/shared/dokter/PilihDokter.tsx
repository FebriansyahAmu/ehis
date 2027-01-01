"use client";

import { useId, useState } from "react";
import { Check, ChevronsUpDown, RotateCcw, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import type { DokterKunjunganDTO } from "@/lib/api/dokterKunjungan/dokterKunjungan";
import { cn } from "@/lib/ui/utils";
import type { DaftarDokter } from "./useDokterKunjungan";

export interface KelompokDokter {
  judul: string;
  anggota: (dokter: DokterKunjunganDTO) => boolean;
}

const KELOMPOK: readonly KelompokDokter[] = [
  { judul: "DPJP pasien ini", anggota: (d) => d.dpjp },
  { judul: "Bertugas di ruangan ini", anggota: (d) => !d.dpjp && d.diRuangan },
  { judul: "Dokter lain", anggota: (d) => !d.dpjp && !d.diRuangan },
];

const cocok = (_nilai: string, cari: string, kunci: string[] = []) => {
  const teks = kunci.join(" ").toLowerCase();
  return cari.toLowerCase().trim().split(/\s+/).every((kata) => teks.includes(kata)) ? 1 : 0;
};

interface Props {
  id: string;
  daftar: DaftarDokter;
  kelompok?: readonly KelompokDokter[];
  pegawaiId: string;
  nama: string;
  onPilih: (dokter: DokterKunjunganDTO) => void;
  salah?: boolean;
  describedBy?: string;
}

function IsiDaftar({ daftar: { data, galat, muat }, kelompok = KELOMPOK, pegawaiId, onPilih }: Pick<Props, "daftar" | "kelompok" | "pegawaiId" | "onPilih">) {
  if (!data && galat) {
    return (
      <div role="alert" className="flex flex-col items-start gap-1.5 px-3 py-4 text-xs/relaxed text-rose-800">
        Daftar dokter tidak bisa dimuat. {galat}.
        <Button type="button" variant="outline" size="xs" onClick={() => void muat()}>
          <RotateCcw aria-hidden="true" /> Coba lagi
        </Button>
      </div>
    );
  }
  if (!data) {
    return (
      <p className="flex items-center justify-center gap-2 px-3 py-5 text-xs text-slate-600">
        <Spinner aria-hidden="true" className="size-3.5" /> Memuat daftar dokter
      </p>
    );
  }
  return (
    <>
      <CommandEmpty className="px-3 py-5 text-center text-xs text-slate-600">Dokter tidak ditemukan.</CommandEmpty>
      {kelompok.map(({ judul, anggota }) => {
        const isi = data.filter(anggota);
        return isi.length > 0 && (
          <CommandGroup key={judul} heading={judul}>
            {isi.map((d) => (
              <CommandItem
                key={d.pegawaiId}
                value={d.pegawaiId}
                keywords={[d.nama, d.spesialistik ?? ""]}
                onSelect={() => onPilih(d)}
                className="gap-2 py-1.5 text-xs"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-slate-900">{d.nama}</span>
                  {d.spesialistik && <span className="block text-[11px] text-slate-600">{d.spesialistik}</span>}
                </span>
                {d.pegawaiId === pegawaiId && <Check aria-label="terpilih" className="size-3.5 text-sky-700" />}
              </CommandItem>
            ))}
          </CommandGroup>
        );
      })}
    </>
  );
}

export function PilihDokter({ id, daftar, kelompok, pegawaiId, nama, onPilih, salah = false, describedBy }: Props) {
  const idDaftar = useId();
  const [buka, setBuka] = useState(false);

  return (
    <Popover open={buka} onOpenChange={setBuka}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={buka}
          aria-controls={idDaftar}
          aria-invalid={salah || undefined}
          aria-describedby={describedBy}
          className={cn(
            "flex h-8 w-full min-w-0 items-center gap-2 rounded-md border bg-white px-2.5 text-left text-xs outline-none transition-colors hover:bg-slate-50",
            "focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1",
            nama ? "border-slate-300 text-slate-900" : "border-slate-200 text-slate-600",
            salah && "border-rose-300 bg-rose-50/60",
          )}
        >
          <Stethoscope aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" />
          <span className="min-w-0 flex-1 truncate">{nama || "Pilih dokter"}</span>
          <ChevronsUpDown aria-hidden="true" className="size-3.5 shrink-0 text-slate-500" />
        </button>
      </PopoverTrigger>
      <PopoverContent id={idDaftar} align="start" sideOffset={6} data-accent="sky" className="z-60 w-(--radix-popover-trigger-width) min-w-72 p-0">
        <Command label="Pilih dokter" filter={cocok}>
          <CommandInput placeholder="Cari nama atau spesialistik" className="text-base md:text-sm" />
          <CommandList className="relative max-h-64">
            <IsiDaftar
              daftar={daftar}
              kelompok={kelompok}
              pegawaiId={pegawaiId}
              onPilih={(d) => {
                onPilih(d);
                setBuka(false);
              }}
            />
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
