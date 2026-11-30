"use client";

// Kartu "Mendekati kedaluwarsa" Beranda Inventory: batch bersaldo dengan ED ≤ 90 hari (termasuk
// yang SUDAH lewat — masih di rak, perlu ditarik), urut ED terdekat (FEFO). Saringan per rentang
// sisa hari memakai jumlah TOTAL dari server (`kpi.expiringRentang`, hari kalender zona RS); daftar
// = potongan teratas. Sisa hari per baris dihitung dari tanggal kalender, bukan selisih jam.
// Komponen shadcn: Card · Button · Badge (BadgeNada) · Skeleton · Empty (KosongData).

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarCheck, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { BADGE } from "@/components/bpjs/shared/badge";
import type { InvBerandaDTO } from "@/lib/api/inventory/dashboard";
import type { InvExpiringRow } from "@/lib/schemas/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import { RENTANG_ED, angka, fmtTanggal, labelSisa, rentangED, sisaHari, type RentangED } from "./berandaShared";

const BATAS = 8;
type Saring = "semua" | RentangED;

function Kerangka() {
  return (
    <ul className="flex flex-col gap-1 px-4" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="size-8 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-2.5 w-52" />
          </div>
          <Skeleton className="h-4 w-16" />
        </li>
      ))}
    </ul>
  );
}

export default function KartuKedaluwarsa({
  siap,
  rows,
  kpi,
  sekarang,
  bolehMonitoring,
}: {
  siap: boolean;
  rows: InvExpiringRow[];
  kpi: InvBerandaDTO["kpi"] | null;
  sekarang: Date;
  bolehMonitoring: boolean;
}) {
  const id = useId();
  const [saring, setSaring] = useState<Saring>("semua");

  const total: Record<Saring, number> = {
    semua: kpi?.expiring ?? 0,
    lewat: kpi?.expiringRentang.lewat ?? 0,
    d30: kpi?.expiringRentang.d30 ?? 0,
    d90: kpi?.expiringRentang.d90 ?? 0,
  };
  const opsi = [
    { value: "semua" as const, label: "Semua", jumlah: total.semua },
    ...(["lewat", "d30", "d90"] as const).map((k) => ({ value: k, label: RENTANG_ED[k].label, jumlah: total[k] })).filter((o) => o.jumlah > 0),
  ];
  const aktif: Saring = opsi.some((o) => o.value === saring) ? saring : "semua";
  const dgnSisa = rows.filter((r) => r.expiryDate).map((r) => ({ r, sisa: sisaHari(r.expiryDate, sekarang) }));
  const tersaring = aktif === "semua" ? dgnSisa : dgnSisa.filter((x) => rentangED(x.sisa) === aktif);
  const tampil = tersaring.slice(0, BATAS);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Mendekati kedaluwarsa" deskripsi="Batch bersaldo dengan ED ≤ 90 hari — keluarkan yang terdekat dulu (FEFO)">
          {siap && total.semua > 0 && <SegmenFilter label="Saring sisa hari kedaluwarsa" opsi={opsi} value={aktif} onChange={setSaring} />}
        </KepalaKartu>

        {!siap ? (
          <Kerangka />
        ) : total.semua === 0 ? (
          <KosongData ikon={CalendarCheck} judul="Tidak ada batch akan kedaluwarsa" deskripsi="Semua batch bersaldo punya ED lebih dari 90 hari lagi." />
        ) : tampil.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            Batch di rentang ini berada di luar daftar ringkas (urut ED terdekat).
            {bolehMonitoring && " Buka Monitoring untuk daftar lengkap."}
          </p>
        ) : (
          <ul className="flex flex-col px-2">
            {tampil.map(({ r, sisa }) => {
              const rentang = RENTANG_ED[rentangED(sisa)];
              return (
                <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2.5">
                  <span aria-hidden="true" className={cn("flex size-8 items-center justify-center rounded-lg", BADGE[rentang.tone])}>
                    <CalendarClock className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="truncate text-xs font-semibold">{r.nama}</p>
                    <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                      Batch {r.batchNo} · {r.locationNama}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <BadgeNada tone={rentang.tone}>{labelSisa(sisa)}</BadgeNada>
                    <span className="text-[10.5px] text-muted-foreground tabular-nums">
                      <time dateTime={r.expiryDate}>{fmtTanggal(r.expiryDate)}</time> · {angka(r.qty)} {r.satuan}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {siap && total.semua > 0 && (
          <div className="-mb-1 flex flex-wrap items-center justify-between gap-2 px-3">
            <p className="px-1 text-[11px] text-muted-foreground tabular-nums">
              {total[aktif] > tampil.length ? `Menampilkan ${tampil.length} dari ${angka(total[aktif])}` : null}
            </p>
            {bolehMonitoring && (
              <Button asChild variant="ghost" size="xs" className="text-emerald-800 hover:text-emerald-900">
                <Link href="/ehis-inventory/monitoring?tampil=ed">
                  Lihat semua batch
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
