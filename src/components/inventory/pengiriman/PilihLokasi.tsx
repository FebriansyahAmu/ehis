"use client";

// Pilihan lokasi farmasi (gudang / depo) sebagai kartu radio — bukan dropdown. Lokasi farmasi
// sedikit, jadi semua pilihan langsung terlihat. Satu lokasi bisa dinonaktifkan dengan alasan
// (mis. tujuan transfer = sumber). Galat validasi ditautkan ke grup radio.
// Komponen shadcn: RadioGroup · Label · Skeleton · Alert (GalatSederhana).

import { MapPin, Warehouse } from "lucide-react";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import type { InvLocationDTO } from "@/lib/api/inventory/stock";
import { cn } from "@/lib/ui/utils";

const TIPE: Record<InvLocationDTO["tipe"], string> = { Gudang: "Gudang", Depo: "Depo farmasi", Unit: "Persediaan ruangan" };
const RADIO = "bg-white text-emerald-600 data-[state=checked]:border-emerald-600 [&_svg]:fill-emerald-600";

export default function PilihLokasi({
  id,
  legend,
  lokasi,
  galatMuat,
  onUlang,
  value,
  onChange,
  nonaktif,
  galat,
}: {
  /** id fieldset — dipakai pemanggil untuk memindah fokus saat validasi gagal. */
  id: string;
  legend: string;
  /** null = sedang dimuat. */
  lokasi: readonly InvLocationDTO[] | null;
  galatMuat: string | null;
  onUlang: () => void;
  value: string;
  onChange: (id: string) => void;
  /** Lokasi yang tidak bisa dipilih + alasannya. */
  nonaktif?: { id: string; alasan: string } | null;
  galat?: string | null;
}) {
  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">
        {legend} <span aria-hidden="true">*</span>
      </legend>
      {galatMuat ? (
        <GalatSederhana judul="Daftar lokasi gagal dimuat" pesan={galatMuat} onUlang={onUlang} />
      ) : !lokasi ? (
        <KerangkaDaftar baris={2} tinggi="h-11" />
      ) : lokasi.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-muted-foreground">
          <Warehouse aria-hidden="true" className="size-4" />
          Belum ada lokasi farmasi. Tambahkan ruangan bertipe Farmasi/Gudang Farmasi di Master Unit & Ruangan.
        </p>
      ) : (
        <RadioGroup
          value={value}
          onValueChange={onChange}
          required
          aria-invalid={galat ? true : undefined}
          aria-describedby={galat ? `${id}-galat` : undefined}
          className="grid gap-1.5 sm:grid-cols-2"
        >
          {lokasi.map((l) => {
            const mati = nonaktif?.id === l.id;
            return (
              <Label
                key={l.id}
                htmlFor={`${id}-${l.id}`}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 font-normal transition-colors hover:bg-slate-100",
                  "has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-emerald-200",
                  mati && "cursor-not-allowed opacity-55 hover:bg-slate-50",
                )}
              >
                <RadioGroupItem id={`${id}-${l.id}`} value={l.id} disabled={mati} className={RADIO} />
                <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-xs font-semibold">{l.nama}</span>
                  <span className="text-[11px] text-muted-foreground">{mati ? nonaktif?.alasan : TIPE[l.tipe]}</span>
                </span>
              </Label>
            );
          })}
        </RadioGroup>
      )}
      {galat && (
        <p id={`${id}-galat`} className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </fieldset>
  );
}
