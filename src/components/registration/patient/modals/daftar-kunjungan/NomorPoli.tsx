"use client";

import { strukPoli, type DataStrukPoli } from "@/components/cetakan/strukAntrean/isiStruk";
import { TombolCetakStruk } from "@/components/cetakan/strukAntrean/TombolCetakStruk";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";

export function NomorPoli(data: DataStrukPoli) {
  const { nomor, poli, tanggal, booking } = data;
  return (
    <section
      aria-label="Nomor antrean poliklinik"
      className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200/70 ring-inset"
    >
      <p className="text-4xl leading-none font-semibold tracking-tight whitespace-nowrap text-emerald-800 tabular-nums">{nomor}</p>
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-medium text-slate-900">Nomor antrean {poli}</p>
        <p className="text-xs text-muted-foreground">
          {booking
            ? `Berlaku ${tanggal}. Pasien check-in di anjungan atau loket admisi dahulu, lalu dipanggil dengan nomor ini.`
            : "Sampaikan ke pasien. Nomor ini yang dipanggil di layar poliklinik."}
        </p>
      </div>
      <TombolCetakStruk className={cn(SENTUH, "bg-white")} struk={strukPoli(data)}>
        Cetak nomor
      </TombolCetakStruk>
    </section>
  );
}
