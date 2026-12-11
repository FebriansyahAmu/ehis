"use client";

// Peta tempat tidur Rawat Inap — dialog layar penuh shadcn (REFERENSI, read-only). Seluruh bed
// bangsal RI (master Location) + okupansi nyata (alokasi aktif): Tersedia · Terisi (+ pasien) ·
// Dipesan · Nonaktif, dikelompokkan per bangsal. Saring kelas & status (grup tombol), cari bed /
// bangsal / pasien. Bed terisi pasien census RI = tautan ke rekam medisnya. Tanpa aksi tulis
// (reservasi lewat alur admisi). Komponen shadcn: Dialog · Input · Button · Empty.

import { useMemo, useState } from "react";
import Link from "next/link";
import { BedDouble, CalendarDays, CircleSlash, Search, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/ui/utils";
import type { RIKelas } from "@/lib/data";
import {
  type BedItem, BED_STATE_TONE, RI_KELAS_CFG, RI_KELAS_ORDER, borTone, countBeds, fmtTgl,
} from "./riLandingShared";
import { KelasChip, KomposisiBar, Segmen } from "./riUi";

export type PetaStatus = "all" | "available" | "occupied" | "reserved";

export interface PetaState {
  buka: boolean;
  kelas: RIKelas | "Semua";
  status: PetaStatus;
  /** Naik tiap kali dibuka → saringan direset ke nilai awal. */
  kunci: number;
}

export function RIBedMapModal({
  items, peta, onOpenChange, pasienRi,
}: {
  items: BedItem[];
  peta: PetaState;
  onOpenChange: (buka: boolean) => void;
  /** Kunjungan census RI (bed terisinya bisa dibuka ke rekam medis). */
  pasienRi: Set<string>;
}) {
  return (
    <Dialog open={peta.buka} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-accent="emerald"
        className="inset-3 flex w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-xl border-0 bg-slate-50 p-0 sm:max-w-none md:inset-6"
      >
        <IsiPeta key={peta.kunci} items={items} awal={peta} pasienRi={pasienRi} />
      </DialogContent>
    </Dialog>
  );
}

function IsiPeta({ items, awal, pasienRi }: { items: BedItem[]; awal: PetaState; pasienRi: Set<string> }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PetaStatus>(awal.status);
  const [kelas, setKelas] = useState<RIKelas | "Semua">(awal.kelas);

  const counts = useMemo(() => countBeds(items), [items]);
  const tone = borTone(counts.bor);

  const kelasHadir = useMemo(() => {
    const ada = new Set(items.map((it) => it.kelas));
    return RI_KELAS_ORDER.filter((k) => ada.has(k));
  }, [items]);

  // Jumlah per status mengikuti saringan kelas (agar angka di tombol = isi yang akan tampil).
  const perStatus = useMemo(() => {
    const dalamKelas = kelas === "Semua" ? items : items.filter((it) => it.kelas === kelas);
    return countBeds(dalamKelas);
  }, [items, kelas]);

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const byRoom = new Map<string, { room: BedItem["room"]; kelas: RIKelas; beds: BedItem[] }>();
    for (const it of items) {
      if (kelas !== "Semua" && it.kelas !== kelas) continue;
      if (status !== "all" && it.state !== status) continue;
      if (
        needle &&
        ![it.bed.kode, it.bed.name, it.room.name, it.alloc?.pasienNama ?? "", it.alloc?.pasienNoRm ?? ""]
          .some((v) => v.toLowerCase().includes(needle))
      ) continue;
      const g = byRoom.get(it.room.id) ?? { room: it.room, kelas: it.kelas, beds: [] };
      g.beds.push(it);
      byRoom.set(it.room.id, g);
    }
    return [...byRoom.values()].sort(
      (a, b) => RI_KELAS_ORDER.indexOf(a.kelas) - RI_KELAS_ORDER.indexOf(b.kelas) || a.room.name.localeCompare(b.room.name, "id"),
    );
  }, [items, q, status, kelas]);

  const jumlahTampil = groups.reduce((n, g) => n + g.beds.length, 0);
  const tersaring = q.trim() !== "" || status !== "all" || kelas !== "Semua";

  return (
    <>
      {/* Kepala: judul + ringkasan */}
      <header className="shrink-0 bg-white px-4 pt-3.5 pb-3 shadow-xs sm:px-5">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <BedDouble className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-sm font-semibold text-slate-900">Peta tempat tidur rawat inap</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Okupansi seluruh bangsal dari master tempat tidur. Hanya untuk dilihat — reservasi lewat admisi.
            </DialogDescription>
          </div>
          <span className={cn("hidden shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium tabular-nums sm:inline-flex", tone.badge)}>
            BOR {counts.bor}% · {tone.label}
          </span>
          <DialogClose asChild>
            <Button variant="ghost" size="icon-xs" aria-label="Tutup peta tempat tidur">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
        <KomposisiBar counts={counts} className="mt-3" />
      </header>

      {/* Bilah saringan */}
      <div role="toolbar" aria-label="Saringan peta" className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-2.5 sm:px-5">
        <div className="relative w-full sm:w-64">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari bed, bangsal, atau pasien"
            aria-label="Cari bed, bangsal, atau pasien"
            className="h-8 bg-white pl-8 text-xs"
          />
        </div>
        <Segmen
          label="Saring status"
          value={status}
          onChange={setStatus}
          opsi={[
            { value: "all", label: "Semua", n: perStatus.total },
            { value: "available", label: "Tersedia", n: perStatus.available, dot: BED_STATE_TONE.available.bar },
            { value: "occupied", label: "Terisi", n: perStatus.occupied, dot: BED_STATE_TONE.occupied.bar },
            { value: "reserved", label: "Dipesan", n: perStatus.reserved, dot: BED_STATE_TONE.reserved.bar },
          ]}
        />
        {kelasHadir.length > 1 && (
          <Segmen
            label="Saring kelas"
            value={kelas}
            onChange={setKelas}
            opsi={[
              { value: "Semua" as const, label: "Semua kelas" },
              ...kelasHadir.map((k) => ({ value: k, label: RI_KELAS_CFG[k].label, dot: RI_KELAS_CFG[k].dot })),
            ]}
          />
        )}
        <p role="status" className="ml-auto text-[11px] text-muted-foreground tabular-nums">
          {tersaring ? `${jumlahTampil} dari ${counts.total} tempat tidur` : `${counts.total} tempat tidur`}
        </p>
      </div>

      {/* Isi per bangsal */}
      <div className="relative flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-5">
        {groups.length === 0 ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon"><BedDouble aria-hidden="true" /></EmptyMedia>
              <EmptyTitle className="text-sm">Tidak ada tempat tidur yang cocok</EmptyTitle>
              <EmptyDescription className="text-xs">Ubah kata kunci atau saringan.</EmptyDescription>
            </EmptyHeader>
            {tersaring && (
              <Button variant="outline" size="xs" onClick={() => { setQ(""); setStatus("all"); setKelas("Semua"); }}>
                Hapus saringan
              </Button>
            )}
          </Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {groups.map((g) => {
              const gc = countBeds(g.beds);
              return (
                <section key={g.room.id} aria-labelledby={`bangsal-${g.room.id}`} className="rounded-xl bg-white p-3 shadow-xs">
                  <header className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <KelasChip kelas={g.kelas} ikon />
                    <h3 id={`bangsal-${g.room.id}`} className="text-[13px] font-semibold text-slate-900">{g.room.name}</h3>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 tabular-nums">{g.room.kode}</span>
                    <KelasChip kelas={g.kelas} className="text-slate-500" />
                    <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
                      {gc.occupied + gc.reserved}/{gc.total} terisi · <span className="text-emerald-700">{gc.available} tersedia</span>
                    </span>
                  </header>
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
                    {g.beds.map((it) => (
                      <li key={it.bed.id}>
                        <UbinBed item={it} bisaBuka={!!it.alloc && it.state === "occupied" && pasienRi.has(it.alloc.kunjunganId)} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// ── Ubin bed ────────────────────────────────────────────────────────────────────
function UbinBed({ item, bisaBuka }: { item: BedItem; bisaBuka: boolean }) {
  const { bed, state, alloc } = item;
  const t = BED_STATE_TONE[state];
  const sejak = state === "reserved" ? alloc?.reservedAt : alloc?.occupiedAt ?? alloc?.reservedAt;
  const berpasien = state === "occupied" || state === "reserved";

  const isi = (
    <>
      <span aria-hidden="true" className={cn("absolute inset-y-2.5 left-0 w-0.5 rounded-full", t.bar)} />
      <span className="flex items-center justify-between gap-2">
        <span className={cn("text-[13px] font-semibold tabular-nums", state === "inactive" ? "text-slate-400" : "text-slate-900")}>{bed.kode}</span>
        <span className={cn("inline-flex items-center gap-1 text-[10px] font-medium", t.text)}>
          {state === "inactive" ? <CircleSlash aria-hidden="true" className="size-3" /> : <span aria-hidden="true" className={cn("size-1.5 rounded-full", t.bar)} />}
          {t.label}
        </span>
      </span>
      <span className="block truncate text-[10px] text-slate-500">{bed.name}</span>
      {berpasien && (
        <span className="mt-1.5 block border-t border-black/5 pt-1.5">
          <span className="block truncate text-[11px] font-medium text-slate-800">{alloc?.pasienNama ?? "Pasien"}</span>
          <span className="flex items-center justify-between gap-1 text-[10px] text-slate-500 tabular-nums">
            <span className="truncate">{alloc?.pasienNoRm ?? "—"}</span>
            {sejak && (
              <span className="inline-flex shrink-0 items-center gap-0.5">
                <CalendarDays aria-hidden="true" className="size-2.5" />
                {fmtTgl(sejak).replace(/ \d{4}$/, "")}
              </span>
            )}
          </span>
        </span>
      )}
    </>
  );

  const dasar = cn("relative block h-full rounded-lg py-2 pr-2.5 pl-3 ring-1", t.surface);
  if (!bisaBuka || !alloc) return <div className={dasar}>{isi}</div>;
  return (
    <Link
      href={`/ehis-care/rawat-inap/${alloc.kunjunganId}`}
      aria-label={`${bed.kode}, terisi ${alloc.pasienNama ?? "pasien"} — buka rekam medis`}
      className={cn(dasar, "transition-[box-shadow,background-color] outline-none hover:bg-sky-100/70 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-emerald-500/70")}
    >
      {isi}
    </Link>
  );
}
