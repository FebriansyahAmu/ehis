"use client";

// Langkah pilih pasien saat Triase dibuka dari kepala halaman (bukan dari kartu pasien). Triase
// disimpan ke kunjungan IGD (POST /kunjungan/:id/triase), jadi pasien wajib sudah terdaftar —
// pasien datang tanpa pendaftaran diarahkan ke loket Pendaftaran. Kandidat = order belum diterima +
// pasien sedang ditangani; yang belum ditriase di atas. Pilihan = kartu radio (shadcn RadioGroup).
// Komponen shadcn: Input · RadioGroup · Empty.

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Search, UserPlus } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/ui/utils";
import { fmtDurasi, inisial, menitSejak, peringkat, type IgdItem } from "../igdLanding";
import { TriaseLencana } from "../igdUi";

export function PilihPasienTriase({
  kandidat, value, onChange, now,
}: {
  kandidat: readonly IgdItem[];
  value: string;
  onChange: (id: string) => void;
  now: number;
}) {
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const kata = q.trim().toLowerCase();
    return kandidat
      .filter((it) => !kata || it.nama.toLowerCase().includes(kata) || it.noRM.toLowerCase().includes(kata) || it.noKunjungan.toLowerCase().includes(kata))
      .sort((a, b) => Number(a.triase !== null) - Number(b.triase !== null) || peringkat(a.triase) - peringkat(b.triase) || a.waktuIso.localeCompare(b.waktuIso));
  }, [kandidat, q]);

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 id="pilih-pasien-judul" className="text-[13px] font-semibold text-slate-900">Pilih pasien yang ditriase</h3>
        <p className="text-[11px] text-slate-500">Pasien IGD yang terdaftar hari ini — yang belum ditriase tampil paling atas.</p>
      </div>
      <search className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama, No. RM, No. kunjungan"
          aria-label="Cari pasien IGD"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          className="h-8 bg-white pl-8 md:text-xs"
        />
      </search>

      {rows.length === 0 ? (
        <Empty className="rounded-xl bg-slate-50 py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon"><UserPlus aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{kandidat.length === 0 ? "Belum ada pasien IGD" : "Tidak ada yang cocok"}</EmptyTitle>
            <EmptyDescription className="text-xs">Pasien perlu didaftarkan ke IGD sebelum triase dapat disimpan.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <RadioGroup value={value} onValueChange={onChange} aria-labelledby="pilih-pasien-judul" className="grid gap-1.5 @2xl:grid-cols-2">
          {rows.map((it) => (
            <RadioGroupPrimitive.Item
              key={it.id}
              value={it.id}
              className={cn(
                "group/ps flex items-center gap-2.5 rounded-lg bg-white p-2.5 text-left ring-1 ring-slate-200 ring-inset transition-colors outline-none",
                "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring",
                "data-[state=checked]:bg-sky-50 data-[state=checked]:ring-2 data-[state=checked]:ring-sky-500",
              )}
            >
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-700">
                {inisial(it.nama)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-slate-900">{it.nama}</span>
                <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                  {it.noRM} · {it.tahap === "Order" ? `menunggu ${fmtDurasi(menitSejak(it.waktuIso, now))}` : "sedang ditangani"}
                </span>
              </span>
              <TriaseLencana triase={it.triase} ringkas />
              <Check aria-hidden="true" className="hidden size-3.5 shrink-0 text-sky-700 group-data-[state=checked]/ps:block" />
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroup>
      )}

      <p className="text-[11px] text-slate-500">
        Pasien datang belum terdaftar?{" "}
        <Link href="/ehis-registration" className="font-medium text-sky-700 underline-offset-2 hover:underline">Daftarkan di Pendaftaran</Link>
        {" "}— order IGD langsung muncul di halaman ini.
      </p>
    </div>
  );
}
