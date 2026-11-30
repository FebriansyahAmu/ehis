"use client";

// Kartu "Perlu pesan ulang" Beranda Inventory: saldo per lokasi yang jatuh di bawah titik pesan
// ulang (ROP), paling parah dulu (Habis → Kritis → Rendah). Saringan per status memakai jumlah
// TOTAL dari server (`kpi.reorderStatus`), sedangkan daftar = potongan teratas; bila potongan lebih
// sedikit dari total, kartu menyebutnya ("Menampilkan 8 dari 23") dan menautkan ke Monitoring.
// Bilah = stok sekarang terhadap ROP.
// Komponen shadcn: Card · Button · Badge (BadgeNada) · Skeleton · Empty (KosongData).

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, PackageCheck, Pill, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, Meter, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { BADGE } from "@/components/bpjs/shared/badge";
import type { InvBerandaDTO } from "@/lib/api/inventory/dashboard";
import type { InvStockAlertRow } from "@/lib/schemas/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import { STATUS_REORDER, angka, type StatusReorder } from "./berandaShared";

const BATAS = 8;
type Saring = "semua" | StatusReorder;

function Kerangka() {
  return (
    <ul className="flex flex-col gap-1 px-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="size-8 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3 w-44" />
            <Skeleton className="h-1.5 w-40 rounded-full" />
          </div>
          <Skeleton className="h-4 w-14" />
        </li>
      ))}
    </ul>
  );
}

export default function KartuReorder({
  siap,
  rows,
  kpi,
  bolehMonitoring,
}: {
  siap: boolean;
  rows: InvStockAlertRow[];
  kpi: InvBerandaDTO["kpi"] | null;
  bolehMonitoring: boolean;
}) {
  const id = useId();
  const [saring, setSaring] = useState<Saring>("semua");

  const total: Record<Saring, number> = {
    semua: kpi?.reorder ?? 0,
    Habis: kpi?.reorderStatus.habis ?? 0,
    Kritis: kpi?.reorderStatus.kritis ?? 0,
    Rendah: kpi?.reorderStatus.rendah ?? 0,
  };
  const opsi = [
    { value: "semua" as const, label: "Semua", jumlah: total.semua },
    ...(["Habis", "Kritis", "Rendah"] as const).map((s) => ({ value: s, label: STATUS_REORDER[s].label, jumlah: total[s] })).filter((o) => o.jumlah > 0),
  ];
  const aktif: Saring = opsi.some((o) => o.value === saring) ? saring : "semua";
  const tersaring = aktif === "semua" ? rows : rows.filter((r) => r.status === aktif);
  const tampil = tersaring.slice(0, BATAS);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Perlu pesan ulang" deskripsi="Stok per lokasi di bawah titik pesan ulang, paling parah dulu">
          {siap && total.semua > 0 && <SegmenFilter label="Saring status stok" opsi={opsi} value={aktif} onChange={setSaring} />}
        </KepalaKartu>

        {!siap ? (
          <Kerangka />
        ) : total.semua === 0 ? (
          <KosongData ikon={PackageCheck} judul="Semua stok aman" deskripsi="Tidak ada saldo yang jatuh di bawah titik pesan ulang." />
        ) : tampil.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            Barang berstatus ini berada di luar daftar ringkas (urut paling parah).
            {bolehMonitoring && " Buka Monitoring untuk daftar lengkap."}
          </p>
        ) : (
          <ul className="flex flex-col px-2">
            {tampil.map((r) => (
              <BarisReorder key={`${r.itemJenis}-${r.itemId}-${r.locationNama}`} r={r} />
            ))}
          </ul>
        )}

        {siap && total.semua > 0 && (
          <div className="-mb-1 flex flex-wrap items-center justify-between gap-2 px-3">
            <p className="px-1 text-[11px] text-muted-foreground tabular-nums">
              {total[aktif] > tampil.length ? `Menampilkan ${tampil.length} dari ${angka(total[aktif])}` : null}
            </p>
            {bolehMonitoring && (
              <Button asChild variant="ghost" size="xs" className="text-emerald-800 hover:text-emerald-900">
                <Link href="/ehis-inventory/monitoring?tampil=pesan">
                  Buka monitoring
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            )}
          </div>
        )}
      </section>
    </Card>
  );
}

function BarisReorder({ r }: { r: InvStockAlertRow }) {
  const st = STATUS_REORDER[r.status as StatusReorder] ?? STATUS_REORDER.Rendah;
  const rop = Math.max(r.reorderPoint, 1);
  const persen = Math.round((Math.min(r.qty, rop) / rop) * 100);
  const Ikon = r.itemJenis === "BMHP" ? Syringe : Pill;

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2.5">
      <span aria-hidden="true" className={cn("flex size-8 items-center justify-center rounded-lg", BADGE[st.tone])}>
        <Ikon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-semibold">{r.nama}</span>
          <BadgeNada tone={st.tone} titik>
            {st.label}
          </BadgeNada>
        </p>
        <p className="truncate text-[11px] text-muted-foreground">
          {r.locationNama}
          <span className="sr-only"> · {r.itemJenis === "BMHP" ? "BMHP" : "Obat"}</span>
        </p>
        <Meter
          value={Math.min(r.qty, rop)}
          max={rop}
          tone={st.tone}
          label={`Stok ${angka(r.qty)} dari titik pesan ulang ${angka(r.reorderPoint)} (${persen}%)`}
          className="max-w-60"
        />
      </div>
      <p className="text-right leading-tight">
        <span className={cn("block text-xs font-semibold tabular-nums", r.qty <= 0 && "text-rose-800")}>
          {angka(r.qty)} <span className="text-[10.5px] font-normal text-muted-foreground">{r.satuan}</span>
        </span>
        <span className="block text-[10.5px] text-muted-foreground tabular-nums">ROP {angka(r.reorderPoint)}</span>
      </p>
    </li>
  );
}
