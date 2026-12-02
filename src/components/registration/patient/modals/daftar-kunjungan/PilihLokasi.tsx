"use client";

// Pilih poli / ruangan sebagai kartu (bukan dropdown): nama + kode + keterangan (mis. kelas & bed
// tersedia). Daftar panjang (> 8) mendapat kolom saring; pilihan terpilih tetap tampil walau tersaring.

import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { MEDAN_INPUT } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { cn } from "@/lib/ui/utils";
import { GagalMuat, GrupKartu, KartuOpsi, TandaPilih } from "./daftarShared";

export interface OpsiLokasi {
  id: string;
  nama: string;
  kode?: string;
  ket?: ReactNode;
  lencana?: ReactNode;
}

const BATAS_SARING = 8;

export function PilihLokasi({
  id, label, ikon: Ikon, opsi, memuat, gagal, onUlang, pesanGagal, pesanKosong, value, onChange, wajib, galat, hint,
}: {
  id: string;
  label: string;
  ikon: LucideIcon;
  opsi: OpsiLokasi[] | null;
  memuat: boolean;
  gagal: boolean;
  onUlang: () => void;
  pesanGagal: string;
  pesanKosong: ReactNode;
  value: string;
  onChange: (id: string) => void;
  wajib?: boolean;
  galat?: string;
  hint?: ReactNode;
}) {
  const [cari, setCari] = useState("");

  if (memuat) {
    return (
      <div aria-busy="true" aria-label={`Memuat ${label.toLowerCase()}`} className="flex flex-col gap-1.5">
        <Skeleton className="h-3 w-28" />
        <div className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
        </div>
      </div>
    );
  }
  if (gagal) return <GagalMuat pesan={pesanGagal} onUlang={onUlang} />;
  if (!opsi || opsi.length === 0) return <Catatan nada="amber">{pesanKosong}</Catatan>;

  const q = cari.trim().toLowerCase();
  const tampil = q
    ? opsi.filter((o) => o.id === value || o.nama.toLowerCase().includes(q) || (o.kode ?? "").toLowerCase().includes(q))
    : opsi;

  return (
    <GrupKartu
      id={id}
      label={label}
      wajib={wajib}
      galat={galat}
      hint={hint}
      value={value}
      onChange={onChange}
      className="@md:grid-cols-2 @3xl:grid-cols-3"
      aksi={
        opsi.length > BATAS_SARING && (
          <div className="@lg:max-w-xs">
            <label htmlFor={`${id}-saring`} className="sr-only">Saring {label.toLowerCase()}</label>
            <Input
              id={`${id}-saring`}
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder={`Saring ${label.toLowerCase()}…`}
              autoComplete="off"
              enterKeyHint="search"
              className={cn(MEDAN_INPUT, "h-8")}
            />
          </div>
        )
      }
    >
      {tampil.map((o) => (
        <KartuOpsi key={o.id} value={o.id}>
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-md bg-white text-slate-500 ring-1 ring-slate-200 group-data-[state=checked]/opsi:text-emerald-700 [&_svg]:size-3.5">
            <Ikon />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="text-xs font-medium text-slate-900">{o.nama}</span>
              {o.lencana}
            </span>
            {(o.kode || o.ket) && (
              <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground tabular-nums">
                {o.kode}
                {o.kode && o.ket ? " · " : ""}
                {o.ket}
              </span>
            )}
          </span>
          <TandaPilih />
        </KartuOpsi>
      ))}
      {tampil.length === 0 && (
        <p className="col-span-full rounded-lg bg-slate-50 px-3 py-2 text-xs text-muted-foreground">
          Tidak ada yang cocok dengan “{cari.trim()}”.
        </p>
      )}
    </GrupKartu>
  );
}
