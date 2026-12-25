"use client";

// Kartu "Pembayaran terbaru" Beranda Billing: transaksi terakhir lintas counter (pembayaran,
// deposit, refund) dari GET /billing/payments/recent, disaring per kategori. Tiap baris = SATU
// tautan ke rincian tagihan kunjungannya (seluruh baris bisa diklik, tanpa kontrol lain di dalamnya).
// Waktu: jam saja untuk hari ini, tanggal + jam untuk hari sebelumnya, dalam <time dateTime>.
// Komponen shadcn: Card · Item · Button · Badge (BadgeNada) · Skeleton · Empty (KosongData).

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { METODE_CFG, type MetodeBayar } from "@/components/billing/invoice/invoiceShared";
import type { RecentPaymentDTO } from "@/lib/api/billing/invoice";
import { cn } from "@/lib/ui/utils";
import { BadgeNada, GalatSederhana, KARTU, SegmenFilter } from "./berandaUi";
import { hrefTagihan } from "../tagihan/petaTagihan";
import { fmtWaktu, rp, rpRingkas } from "./berandaBillingShared";

type Saring = "semua" | "Pembayaran" | "Deposit" | "Refund";

const NADA_KATEGORI: Record<string, BadgeTone> = { Deposit: "sky", Refund: "rose" };

function Kerangka() {
  return (
    <ul className="flex flex-col gap-1 px-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 py-2">
          <Skeleton className="size-8 rounded-lg" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-2.5 w-52" />
          </div>
          <Skeleton className="h-4 w-16" />
        </li>
      ))}
    </ul>
  );
}

export default function KartuPembayaran({
  siap,
  payments,
  galat,
  sekarang,
  onUlang,
}: {
  siap: boolean;
  payments: RecentPaymentDTO[];
  galat: string | null;
  sekarang: Date;
  onUlang: () => void;
}) {
  const id = useId();
  const [saring, setSaring] = useState<Saring>("semua");

  const hitung = (k: Exclude<Saring, "semua">) => payments.filter((p) => p.kategori === k).length;
  const opsi = [
    { value: "semua" as const, label: "Semua", jumlah: payments.length },
    ...(["Pembayaran", "Deposit", "Refund"] as const)
      .map((k) => ({ value: k, label: k, jumlah: hitung(k) }))
      .filter((o) => o.jumlah > 0),
  ];
  // Saringan aktif yang tak punya data lagi (sesudah muat ulang) → kembali ke Semua.
  const aktif: Saring = opsi.some((o) => o.value === saring) ? saring : "semua";
  const tampil = aktif === "semua" ? payments : payments.filter((p) => p.kategori === aktif);
  const masuk = payments.filter((p) => !p.voided && p.kategori !== "Refund").reduce((a, p) => a + p.nominal, 0);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Pembayaran terbaru"
          deskripsi={
            siap && !galat && payments.length > 0
              ? `${payments.length} transaksi terakhir lintas counter · masuk ${rp(masuk)}`
              : "Transaksi terakhir lintas counter kasir"
          }
        >
          {siap && !galat && opsi.length > 2 && (
            <SegmenFilter label="Saring kategori transaksi" opsi={opsi} value={aktif} onChange={setSaring} />
          )}
        </KepalaKartu>

        {!siap ? (
          <Kerangka />
        ) : galat ? (
          <div className="px-4">
            <GalatSederhana judul="Pembayaran gagal dimuat" pesan={galat} onUlang={onUlang} />
          </div>
        ) : payments.length === 0 ? (
          <KosongData ikon={Inbox} judul="Belum ada pembayaran" deskripsi="Transaksi muncul di sini begitu kasir mencatat pembayaran." />
        ) : (
          <ul className="flex flex-col px-2">
            {tampil.map((p) => (
              <li key={p.id}>
                <BarisPembayaran p={p} sekarang={sekarang} />
              </li>
            ))}
          </ul>
        )}

        {siap && !galat && (
          <div className="-mb-1 flex justify-end px-3">
            <Button asChild variant="ghost" size="xs" className="text-emerald-800 hover:text-emerald-900">
              <Link href="/ehis-billing/pembayaran">
                Buka kasir
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </section>
    </Card>
  );
}

function BarisPembayaran({ p, sekarang }: { p: RecentPaymentDTO; sekarang: Date }) {
  const m = METODE_CFG[p.metode as MetodeBayar] ?? METODE_CFG.Tunai;
  const Ikon = m.icon;
  const refund = p.kategori === "Refund";
  const nadaKategori = NADA_KATEGORI[p.kategori];

  return (
    <Item
      asChild
      size="sm"
      className="group flex-nowrap gap-3 rounded-xl px-2 py-2 hover:bg-slate-50 focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-600"
    >
      <Link href={hrefTagihan(p.kunjunganId)}>
        <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", m.bg, m.text)}>
          <Ikon className="size-4" />
        </span>
        <ItemContent className="min-w-0 gap-0.5">
          <ItemTitle className="w-full min-w-0 gap-1.5 text-xs font-semibold">
            <span className={cn("truncate", p.voided && "text-muted-foreground line-through")}>{p.pasienNama}</span>
            {nadaKategori && <BadgeNada tone={nadaKategori}>{p.kategori}</BadgeNada>}
            {p.voided && <BadgeNada tone="slate">Dibatalkan</BadgeNada>}
          </ItemTitle>
          <ItemDescription className="line-clamp-1 text-[11px] tabular-nums">
            {m.label} · {p.kasir} · {p.noKwitansi}
          </ItemDescription>
        </ItemContent>
        <span className="flex shrink-0 flex-col items-end leading-tight">
          <span
            className={cn(
              "text-xs font-semibold tabular-nums",
              refund ? "text-rose-800" : "text-foreground",
              p.voided && "text-muted-foreground line-through",
            )}
          >
            {refund && "−"}
            {rpRingkas(Math.abs(p.nominal))}
          </span>
          <time dateTime={p.tanggalISO} className="text-[10.5px] text-muted-foreground tabular-nums">
            {fmtWaktu(p.tanggalISO, sekarang)}
          </time>
        </span>
      </Link>
    </Item>
  );
}
