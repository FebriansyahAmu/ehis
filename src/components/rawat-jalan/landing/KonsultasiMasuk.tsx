"use client";

// Konsultasi masuk antar-SMF (sisi KONSULTAN) dari IGD/RI/RJ. Data dimuat induk (satu sumber
// untuk lencana tab & isi). Saring status, urut CITO → Urgen → Rutin lalu terlama menunggu.
// Kartu = satu tujuan (halaman jawab /rawat-jalan/konsultasi/:id) lewat stretched link pada nama.
// Komponen shadcn: Empty · Skeleton · Alert (GalatSederhana).

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, MessageSquare, User } from "lucide-react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { cn } from "@/lib/ui/utils";
import type { KonsultasiWorklistDTO } from "@/lib/api/konsultasi/konsultasi";
import { STATUS_CONFIG, URGENCY_CONFIG, elapsedSince } from "@/components/shared/medical-records/konsultasi/konsultasiShared";
import { Segmen } from "./rjUi";

type Saring = "Semua" | "Terkirim" | "Diterima" | "Dijawab";
const URUT_URGENSI: Record<string, number> = { CITO: 0, Urgen: 1, Rutin: 2 };

const UNIT: Record<string, { label: string; dot: string }> = {
  IGD: { label: "IGD", dot: "bg-rose-500" },
  RawatInap: { label: "Rawat Inap", dot: "bg-emerald-500" },
  RawatJalan: { label: "Rawat Jalan", dot: "bg-sky-500" },
};
const LABEL_STATUS: Record<string, string> = { Terkirim: "Menunggu diterima", Diterima: "Diterima", Dijawab: "Dijawab" };

export function KonsultasiMasuk({
  items, galat, onUlang,
}: {
  /** null = belum dimuat. */
  items: KonsultasiWorklistDTO[] | null;
  galat: string | null;
  onUlang: () => void;
}) {
  const [saring, setSaring] = useState<Saring>("Semua");

  const n = useMemo(() => {
    const c: Record<string, number> = { Semua: items?.length ?? 0 };
    for (const k of items ?? []) c[k.status] = (c[k.status] ?? 0) + 1;
    return c;
  }, [items]);

  const tampil = useMemo(
    () => (items ?? [])
      .filter((k) => saring === "Semua" || k.status === saring)
      .sort((a, b) =>
        (URUT_URGENSI[a.urgency] ?? 9) - (URUT_URGENSI[b.urgency] ?? 9)
        || `${a.tanggalRequest}T${a.waktuRequest}`.localeCompare(`${b.tanggalRequest}T${b.waktuRequest}`)),
    [items, saring],
  );

  if (galat && !items) return <GalatSederhana judul="Konsultasi masuk gagal dimuat" pesan={galat} onUlang={onUlang} />;

  return (
    <div className="@container flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Segmen
          label="Saring status konsultasi"
          value={saring}
          onChange={setSaring}
          opsi={(["Semua", "Terkirim", "Diterima", "Dijawab"] as Saring[]).map((s) => ({
            value: s,
            label: s === "Semua" ? "Semua" : LABEL_STATUS[s],
            dot: s === "Semua" ? undefined : STATUS_CONFIG[s].dot,
            n: n[s] ?? 0,
          }))}
        />
        <p className="text-[11px] text-muted-foreground">Diurutkan menurut urgensi, lalu yang paling lama menunggu.</p>
      </div>

      {items === null ? (
        <div className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl bg-white" />)}
        </div>
      ) : tampil.length === 0 ? (
        <Empty className="rounded-xl bg-white py-12 shadow-xs">
          <EmptyHeader>
            <EmptyMedia variant="icon"><MessageSquare aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{items.length === 0 ? "Tidak ada konsultasi aktif" : "Tidak ada konsultasi dengan status ini"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {items.length === 0 ? "Permintaan konsultasi antar-SMF dari IGD, rawat inap, atau poli lain akan muncul di sini." : "Pilih status lain."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {tampil.map((k) => <li key={k.id}><KartuKonsultasi k={k} /></li>)}
        </ul>
      )}
    </div>
  );
}

function KartuKonsultasi({ k }: { k: KonsultasiWorklistDTO }) {
  const urg = URGENCY_CONFIG[k.urgency];
  const st = STATUS_CONFIG[k.status];
  const unit = UNIT[k.unitAsal] ?? { label: k.unitAsal, dot: "bg-slate-400" };
  const baru = k.status === "Terkirim";
  return (
    <article
      aria-labelledby={`konsul-${k.id}`}
      className={cn(
        "relative flex h-full flex-col rounded-xl bg-white shadow-xs ring-1 ring-transparent transition-[box-shadow]",
        "has-[a:hover]:shadow-md has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring",
        baru && "ring-sky-200",
      )}
    >
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[10px] font-semibold text-sky-800">
          {k.smfSingkatan}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`konsul-${k.id}`} className="truncate text-[13px] font-semibold text-slate-900">
            <Link href={`/ehis-care/rawat-jalan/konsultasi/${k.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
              {k.pasienNama}
            </Link>
          </h3>
          <p className="truncate text-[11px] text-slate-500 tabular-nums">{k.noRM} · {k.noKunjungan}</p>
        </div>
        <span className={cn("inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-[10px] font-semibold", urg.badge)}>{urg.label}</span>
      </header>

      <p className="flex-1 px-3.5 pt-2.5 text-xs text-slate-700 line-clamp-2">{k.situation}</p>

      <div className="flex flex-wrap items-center gap-1.5 px-3.5 pt-2.5 text-[11px]">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", unit.dot)} />
          {unit.label}
        </span>
        <span className="truncate text-slate-600">{k.smfNama}</span>
        <span className={cn("ml-auto inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[10px] font-medium", st.badge)}>
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", st.dot)} />
          {LABEL_STATUS[k.status] ?? k.status}
        </span>
      </div>

      <footer className="mt-3 flex items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-[11px]">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-600">
          <User aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="truncate">{k.dokterPeminta}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-slate-500 tabular-nums">
          <Clock aria-hidden="true" className="size-3 text-slate-400" />
          {elapsedSince(k.tanggalRequest, k.waktuRequest)}
          <ChevronRight aria-hidden="true" className="size-3 text-slate-300" />
        </span>
      </footer>
    </article>
  );
}
