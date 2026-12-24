"use client";

// Riwayat resep Farmasi pasien (lintas kunjungan, berdasarkan No. RM). Saring per status, order yang
// sedang dibuka ditandai, order lain bisa dibuka. Muat ulang tanpa setState sinkron di efek:
// status "memuat" diturunkan dari kunci permintaan.

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Ban, Handshake, Pill } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { Segmen } from "@/components/shared/landing/Segmen";
import { listFarmasiResep } from "@/lib/api/resep/resep";
import { STATUS_CFG, mapDbResepOrder, type FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { PRIORITAS_BADGE, UNIT_CFG } from "@/components/farmasi/landing/farmasiLanding";
import { urlResep } from "@/components/farmasi/urlResep";

type Saring = "semua" | "berjalan" | "selesai" | "kembali" | "batal";

const kelompok = (o: FarmasiOrder): Exclude<Saring, "semua"> =>
  o.status === "Selesai" ? "selesai" : o.status === "Dikembalikan" ? "kembali" : o.status === "Dibatalkan" ? "batal" : "berjalan";

const PENANDA = "h-5 gap-1 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset";

function KartuRiwayat({ h, ini }: { h: FarmasiOrder; ini: boolean }) {
  const st = STATUS_CFG[h.status];
  const batal = h.status === "Dibatalkan";
  const u = UNIT_CFG[h.unit];

  return (
    <li className={cn("rounded-xl border bg-white", ini ? "border-emerald-300 ring-1 ring-emerald-100" : "border-slate-200")}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5">
            <span className={cn("text-xs font-semibold tabular-nums", batal ? "text-slate-500 line-through" : "text-slate-900")}>{h.noOrder}</span>
            {ini && <Badge className={cn(PENANDA, "bg-emerald-50 text-emerald-800 ring-emerald-200")}>Order ini</Badge>}
            <Badge className={cn(PENANDA, st.badge, "ring-1")}>{batal && <Ban aria-hidden="true" />}{st.label}</Badge>
            {h.prioritas !== "Rutin" && <Badge className={cn(PENANDA, PRIORITAS_BADGE[h.prioritas])}>{h.prioritas}</Badge>}
            {h.hasHAM && <Badge className={cn(PENANDA, "bg-rose-50 text-rose-800 ring-rose-200")}>HAM</Badge>}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1"><span aria-hidden="true" className={cn("size-1.5 rounded-full", u.dot)} />{h.unit}</span>
            <span aria-hidden="true">·</span><span>{h.dokterPeminta}</span>
            <span aria-hidden="true">·</span><span className="tabular-nums">{h.tanggal} {h.jam}</span>
          </p>
        </div>
        {!ini && (
          <Button asChild size="xs" variant="outline" className="bg-white">
            <Link href={urlResep(h.id)} aria-label={`Buka resep ${h.noOrder}`}>
              Buka<ArrowUpRight />
            </Link>
          </Button>
        )}
      </div>
      <ul className={cn("flex flex-wrap gap-1.5 px-4 pt-2 pb-3", batal && "opacity-60")} aria-label="Obat">
        {h.items.map((it) => (
          <li key={it.id} className="rounded-md bg-slate-50 px-2 py-1 text-[11px] text-slate-700 ring-1 ring-slate-200 ring-inset">
            <span className="font-medium">{it.namaObat}</span>
            <span className="text-slate-500 tabular-nums"> · {it.jumlah}</span>
          </li>
        ))}
      </ul>
      {h.serahTerima && (
        <p className="flex items-center gap-1.5 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-600">
          <Handshake aria-hidden="true" className="size-3.5 text-emerald-600" />
          Diserahkan pukul <span className="tabular-nums">{h.serahTerima.waktu}</span>
          {h.serahTerima.apoteker && <> oleh {h.serahTerima.apoteker}</>}
        </p>
      )}
    </li>
  );
}

export default function RiwayatResepPane({ order }: { order: FarmasiOrder }) {
  const [muat, setMuat] = useState(0);
  const kunci = `${order.noRM}#${muat}`;
  const [hasil, setHasil] = useState<{ kunci: string; data: FarmasiOrder[]; galat: string | null } | null>(null);
  const [saring, setSaring] = useState<Saring>("semua");

  useEffect(() => {
    const ac = new AbortController();
    listFarmasiResep({ noRM: order.noRM }, ac.signal)
      .then((rows) => setHasil({ kunci, data: rows.map(mapDbResepOrder), galat: null }))
      .catch((e) => {
        if (ac.signal.aborted) return;
        setHasil((p) => ({ kunci, data: p?.data ?? [], galat: pesanGalat(e) }));
      });
    return () => ac.abort();
  }, [order.noRM, kunci]);

  const memuat = hasil?.kunci !== kunci;

  if (!hasil && memuat) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Memuat riwayat resep">
        <Skeleton className="h-7 w-80 max-w-full" />
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
      </div>
    );
  }

  const data = [...(hasil?.data ?? [])].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.jam.localeCompare(a.jam));
  const n = (k: Exclude<Saring, "semua">) => data.filter((o) => kelompok(o) === k).length;
  const tampil = saring === "semua" ? data : data.filter((o) => kelompok(o) === saring);

  return (
    <div className="space-y-3">
      {hasil?.galat && (
        <GalatSederhana judul="Riwayat resep gagal dimuat" pesan={hasil.galat} onUlang={() => setMuat((x) => x + 1)} />
      )}

      {data.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Segmen<Saring>
            label="Saring status resep"
            value={saring}
            onChange={setSaring}
            opsi={[
              { value: "semua", label: "Semua", n: data.length },
              { value: "berjalan", label: "Berjalan", n: n("berjalan") },
              { value: "selesai", label: "Diserahkan", n: n("selesai") },
              ...(n("kembali") > 0 ? [{ value: "kembali" as const, label: "Dikembalikan", n: n("kembali") }] : []),
              ...(n("batal") > 0 ? [{ value: "batal" as const, label: "Dibatalkan", n: n("batal") }] : []),
            ]}
          />
          {memuat && <span role="status" className="text-[11px] text-slate-500">Memuat ulang…</span>}
        </div>
      )}

      {tampil.length === 0 && !hasil?.galat ? (
        <Empty className="rounded-xl bg-white py-10 ring-1 ring-slate-200">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Pill aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">{data.length === 0 ? "Belum ada riwayat resep" : "Tidak ada resep di status ini"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {data.length === 0 ? "Resep pasien ini dari IGD, rawat inap, dan rawat jalan akan tampil di sini." : "Pilih saringan lain."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="space-y-2">
          {tampil.map((o) => <KartuRiwayat key={o.id} h={o} ini={o.id === order.id} />)}
        </ul>
      )}
    </div>
  );
}
