"use client";

// Ruangan & bed IGD (master Location tipe IGD) + okupansi operasional dari alokasi bed aktif.
// Status master = eksistensi (Aktif/Nonaktif/Maintenance); Terisi/Tersedia dari alokasi. Bed terisi
// menampilkan nama pasien dan menjadi tautan ke rekam medisnya. Bilah komposisi per ruangan:
// terisi (sky) · tersedia (emerald) · nonaktif (slate) — celah 2 px, nama aksesibel merangkum isi.
// Komponen shadcn: Empty · Skeleton.

import Link from "next/link";
import { BedDouble, DoorOpen } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { cn } from "@/lib/ui/utils";
import type { BedAllocationDTO } from "@/lib/api/bedAllocation";
import type { LocationNode } from "@/components/master/ruangan/ruanganShared";
import { hitungOkupansi } from "./igdLanding";

const SEG = [
  { k: "terisi", label: "Terisi", bar: "bg-sky-500" },
  { k: "tersedia", label: "Tersedia", bar: "bg-emerald-500" },
  { k: "nonaktif", label: "Nonaktif", bar: "bg-slate-300" },
] as const;

export function RuanganIGD({
  rooms, alokasi, memuat, galat, onUlang,
}: {
  rooms: LocationNode[] | null;
  alokasi: readonly BedAllocationDTO[];
  memuat: boolean;
  galat: string | null;
  onUlang: () => void;
}) {
  if (galat && !rooms) return <GalatSederhana judul="Ruangan IGD gagal dimuat" pesan={galat} onUlang={onUlang} />;
  if (!rooms) {
    return (
      <ul className="grid grid-cols-1 gap-2.5 @xl:grid-cols-2 @5xl:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((i) => <li key={i}><Skeleton className="h-36 rounded-xl bg-white" /></li>)}
      </ul>
    );
  }
  if (rooms.length === 0) {
    return (
      <Empty className="rounded-xl bg-white py-12 shadow-xs">
        <EmptyHeader>
          <EmptyMedia variant="icon"><DoorOpen aria-hidden="true" /></EmptyMedia>
          <EmptyTitle className="text-sm">Belum ada ruangan IGD</EmptyTitle>
          <EmptyDescription className="text-xs">Tambahkan di Master → Unit &amp; Ruangan dengan tipe IGD.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const byBed = new Map(alokasi.map((a) => [a.bedId, a]));
  const dipakai = new Set(byBed.keys());

  return (
    <div className="@container flex flex-col gap-3">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
        {SEG.map((s) => (
          <span key={s.k} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={cn("size-2 rounded-sm", s.bar)} /> {s.label}
          </span>
        ))}
        <span className="text-slate-400">· Bed terisi menautkan ke rekam medis pasien</span>
      </p>
      <ul className={cn("grid grid-cols-1 gap-2.5 @xl:grid-cols-2 @5xl:grid-cols-3", memuat && "opacity-80")}>
        {rooms.map((room) => {
          const o = hitungOkupansi([room], dipakai);
          return (
            <li key={room.id}>
              <article aria-labelledby={`ruang-${room.id}`} className="flex h-full flex-col gap-2.5 rounded-xl bg-white p-3.5 shadow-xs">
                <header className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 id={`ruang-${room.id}`} className="truncate text-[13px] font-semibold text-slate-900">{room.name}</h3>
                    <p className="text-[11px] text-slate-500 tabular-nums">{room.kode} · kapasitas {room.kapasitas}</p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className={cn("block text-base leading-tight font-semibold tabular-nums", o.tersedia === 0 && o.total > 0 ? "text-amber-800" : "text-slate-900")}>
                      {o.tersedia}<span className="text-xs font-medium text-slate-400"> / {o.total - o.nonaktif}</span>
                    </span>
                    <span className="text-[10px] text-slate-500">tersedia</span>
                  </p>
                </header>

                {o.total > 0 && (
                  <div
                    role="img"
                    aria-label={`${room.name}: ${o.terisi} terisi, ${o.tersedia} tersedia${o.nonaktif ? `, ${o.nonaktif} nonaktif` : ""}`}
                    className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100"
                  >
                    {SEG.filter((s) => o[s.k] > 0).map((s) => (
                      <span key={s.k} className={cn("h-full first:rounded-l-full last:rounded-r-full", s.bar)} style={{ flexGrow: o[s.k], flexBasis: 0 }} />
                    ))}
                  </div>
                )}

                {room.beds.length === 0 ? (
                  <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <BedDouble aria-hidden="true" className="size-3" /> Tanpa bed terdaftar
                  </p>
                ) : (
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5">
                    {room.beds.map((bed) => {
                      const a = byBed.get(bed.id);
                      const aktif = bed.status === "active";
                      const terisi = aktif && !!a;
                      const isi = (
                        <>
                          <span className="flex items-center gap-1 text-[11px] font-semibold tabular-nums">
                            <BedDouble aria-hidden="true" className="size-3 shrink-0 opacity-70" />
                            {bed.kode}
                          </span>
                          <span className="block truncate text-[10px]">
                            {terisi ? (a.pasienNama ?? "Terisi") : aktif ? "Tersedia" : bed.status === "suspended" ? "Maintenance" : "Nonaktif"}
                          </span>
                        </>
                      );
                      const kelas = cn(
                        "block rounded-lg px-2 py-1.5",
                        terisi ? "bg-sky-50 text-sky-900 ring-1 ring-sky-200 ring-inset" : aktif ? "bg-emerald-50 text-emerald-900" : "bg-slate-100 text-slate-500",
                      );
                      return (
                        <li key={bed.id} title={bed.name}>
                          {terisi ? (
                            <Link
                              href={`/ehis-care/igd/${a.kunjunganId}`}
                              className={cn(kelas, "outline-none transition-colors hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-ring")}
                            >
                              {isi}
                              <span className="sr-only">, buka rekam medis</span>
                            </Link>
                          ) : (
                            <span className={kelas}>{isi}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
