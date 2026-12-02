"use client";

// Peta bed ruangan rawat inap — langsung di dalam langkah (modal kedua di atas Dialog tidak bisa
// dipakai). Tiap bed = kartu radio: tersedia → bisa dipilih; terisi / dipesan / nonaktif → nonaktif
// dengan keterangan teks (bukan warna saja) + nama pemakai. Bed opsional: boleh direservasi nanti.

import { useMemo, useState } from "react";
import { BedDouble, BedSingle, CircleSlash, Clock3, User } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import type { BedSubRecord, LocationNode } from "@/components/master/ruangan/ruanganShared";
import type { BedAllocationDTO } from "@/lib/api/bedAllocation";
import { cn } from "@/lib/ui/utils";
import { GrupKartu, KartuOpsi, TandaPilih } from "./daftarShared";

type Keadaan = "tersedia" | "terisi" | "dipesan" | "nonaktif";

const KEADAAN: Record<Keadaan, { label: string; ikon: typeof BedSingle; kelas: string }> = {
  tersedia: { label: "Tersedia", ikon: BedSingle, kelas: "text-emerald-800" },
  terisi: { label: "Terisi", ikon: User, kelas: "text-rose-800" },
  dipesan: { label: "Dipesan", ikon: Clock3, kelas: "text-amber-800" },
  nonaktif: { label: "Nonaktif", ikon: CircleSlash, kelas: "text-slate-500" },
};

export function keadaanBed(bed: BedSubRecord, alloc?: BedAllocationDTO): Keadaan {
  if (bed.status !== "active") return "nonaktif";
  if (!alloc) return "tersedia";
  return alloc.status === "Reserved" ? "dipesan" : "terisi";
}

export function PilihBed({
  id, room, allocByBed, value, onChange,
}: {
  id: string;
  room: LocationNode;
  allocByBed: Map<string, BedAllocationDTO>;
  value: string;
  onChange: (bed: BedSubRecord | null) => void;
}) {
  const [hanyaTersedia, setHanyaTersedia] = useState(false);

  const beds = useMemo(
    () =>
      [...room.beds]
        .sort((a, b) => a.kode.localeCompare(b.kode, "id", { numeric: true }))
        .map((bed) => {
          const alloc = allocByBed.get(bed.id);
          return { bed, alloc, k: keadaanBed(bed, alloc) };
        }),
    [room.beds, allocByBed],
  );
  const jumlah = (k: Keadaan) => beds.filter((b) => b.k === k).length;
  const tersedia = jumlah("tersedia");
  const tampil = hanyaTersedia ? beds.filter((b) => b.k === "tersedia" || b.bed.id === value) : beds;

  if (beds.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs text-muted-foreground">
        Ruangan ini belum punya data bed di master Ruangan.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <GrupKartu
        id={id}
        label={`Bed di ${room.name}`}
        hint={
          tersedia > 0
            ? "Opsional — bed terpilih direservasi saat pendaftaran dan ditempati saat bangsal menerima pasien."
            : "Tidak ada bed tersedia. Daftarkan tanpa bed lalu atur di bangsal, atau pilih ruangan lain."
        }
        value={value}
        onChange={(v) => onChange(beds.find((b) => b.bed.id === v)?.bed ?? null)}
        className="grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]"
        aksi={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <ul aria-label="Ringkasan bed" className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums">
              {(["tersedia", "terisi", "dipesan", "nonaktif"] as const).map((k) => {
                const n = jumlah(k);
                if (n === 0 && k !== "tersedia") return null;
                const c = KEADAAN[k];
                return (
                  <li key={k} className={cn("inline-flex items-center gap-1", c.kelas)}>
                    <c.ikon aria-hidden="true" className="size-3" />
                    {n} {c.label.toLowerCase()}
                  </li>
                );
              })}
            </ul>
            <label className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-slate-600">
              <Switch
                checked={hanyaTersedia}
                onCheckedChange={setHanyaTersedia}
                className="focus-visible:ring-2 focus-visible:ring-emerald-600 data-[state=unchecked]:bg-slate-400"
              />
              Hanya yang tersedia
            </label>
          </div>
        }
      >
        {tampil.map(({ bed, alloc, k }) => {
          const c = KEADAAN[k];
          const pemakai = alloc?.pasienNama?.trim();
          return (
            <KartuOpsi
              key={bed.id}
              value={bed.id}
              disabled={k !== "tersedia"}
              className={cn("flex-col gap-1 p-2", k !== "tersedia" && "bg-white")}
            >
              <span className="flex w-full items-center gap-1.5">
                <BedDouble aria-hidden="true" className="size-3.5 text-slate-400 group-data-[state=checked]/opsi:text-emerald-700" />
                <span className="text-xs font-semibold text-slate-900 tabular-nums">{bed.kode}</span>
                {k === "tersedia" && <TandaPilih className="ml-auto mt-0" />}
              </span>
              <span className={cn("inline-flex items-center gap-1 text-[11px]", c.kelas)}>
                <c.ikon aria-hidden="true" className="size-3 shrink-0" />
                {c.label}
              </span>
              {pemakai && (
                <span className="w-full truncate text-[11px] text-muted-foreground" title={pemakai}>
                  {pemakai}
                </span>
              )}
            </KartuOpsi>
          );
        })}
      </GrupKartu>
      {value && (
        <Button
          type="button"
          variant="link"
          size="xs"
          onClick={() => onChange(null)}
          className="h-6 w-fit px-0 text-[11px] font-normal text-muted-foreground hover:text-foreground"
        >
          Lepas pilihan bed
        </Button>
      )}
    </div>
  );
}
