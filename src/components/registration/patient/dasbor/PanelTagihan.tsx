"use client";

// Panel Tagihan — ringkasan tagihan per kunjungan (proyeksi billing NYATA untuk pasien DB).
// Hanya info: tiap baris menautkan ke rincian di modul Billing (tab baru); pembayaran, deposit,
// refund & kwitansi dikelola di Billing Kasir. Ringkasan di atas: total · dibayar · sisa (rose).

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ExternalLink, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { BillingRecord, KunjunganRecord } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { UNIT_CFG } from "../config";
import { UUID_RE, fmtTanggal, rupiah } from "./dasborShared";

const BATAS = 6;

const NADA: Record<string, BadgeTone> = {
  Lunas: "emerald",
  "Lunas Sebagian": "amber",
  "Belum Lunas": "rose",
  "Proses Klaim": "amber",
  Ditanggung: "sky",
};

export function PanelTagihan({ tagihan, kunjungan }: { tagihan: readonly BillingRecord[]; kunjungan: readonly KunjunganRecord[] }) {
  const [semua, setSemua] = useState(false);
  const urut = [...tagihan].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const tampil = semua ? urut : urut.slice(0, BATAS);
  const total = urut.reduce((s, b) => s + b.totalBiaya, 0);
  const dibayar = urut.reduce((s, b) => s + b.dibayar, 0);
  const sisa = urut.reduce((s, b) => s + Math.max(0, b.totalBiaya - b.dibayar), 0);

  // Record NYATA: id = kunjunganId (UUID) → rincian langsung. Demo: cari UUID lewat No. kunjungan.
  const kidByNo = new Map(kunjungan.map((k) => [k.noKunjungan, k.id] as const));
  const href = (b: BillingRecord) => {
    const kid = UUID_RE.test(b.id) ? b.id : kidByNo.get(b.noKunjungan);
    return kid && UUID_RE.test(kid) ? `/ehis-billing/tagihan/kunjungan/${kid}` : "/ehis-billing/tagihan";
  };

  const bukaBilling = (
    <Button asChild variant="outline" size="xs" className={cn(SENTUH, "w-fit")}>
      <Link href="/ehis-billing/tagihan" target="_blank" rel="noopener noreferrer">
        <Receipt aria-hidden="true" />
        Buka Billing Kasir
        <span className="sr-only"> (tab baru)</span>
      </Link>
    </Button>
  );

  if (urut.length === 0) {
    return (
      <KosongData ikon={Receipt} judul="Belum ada tagihan" deskripsi="Tagihan muncul setelah ada kunjungan berbiaya.">
        {bukaBilling}
      </KosongData>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
        <div>
          <dt className="text-[11px] text-muted-foreground">Total</dt>
          <dd className="font-semibold text-slate-900 tabular-nums">{rupiah(total)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Dibayar</dt>
          <dd className="font-semibold text-slate-900 tabular-nums">{rupiah(dibayar)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Sisa</dt>
          <dd className={cn("font-semibold tabular-nums", sisa > 0 ? "text-rose-700" : "text-emerald-800")}>{rupiah(sisa)}</dd>
        </div>
      </dl>

      <ul className="flex flex-col divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200/80 ring-inset">
        {tampil.map((b) => {
          const uc = UNIT_CFG[b.unit];
          const Ikon = uc.icon;
          const s = Math.max(0, b.totalBiaya - b.dibayar);
          return (
            <li key={b.id}>
              <Link
                href={href(b)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 px-3 py-2.5 outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-inset"
              >
                <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-md [&_svg]:size-3.5", uc.bg, uc.text)}>
                  <Ikon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-900">
                    {b.unit} <span className="font-normal text-muted-foreground">· {b.penjamin}</span>
                  </span>
                  <span className="block text-[11px] text-muted-foreground tabular-nums">{fmtTanggal(b.tanggal)} · {b.noKunjungan}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xs font-semibold text-slate-900 tabular-nums">{rupiah(b.totalBiaya)}</span>
                  {s > 0 && b.status !== "Lunas" ? (
                    <span className="block text-[11px] text-rose-700 tabular-nums">sisa {rupiah(s)}</span>
                  ) : null}
                </span>
                <BadgeNada tone={NADA[b.status] ?? "slate"} className="hidden shrink-0 @md:inline-flex">{b.status}</BadgeNada>
                <ExternalLink aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
                <span className="sr-only"> — status {b.status}, buka rincian di Billing (tab baru)</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {urut.length > BATAS ? (
          <Button type="button" variant="ghost" size="xs" onClick={() => setSemua((v) => !v)} className={cn(SENTUH, "text-slate-700")}>
            <ChevronDown aria-hidden="true" className={cn("transition-transform motion-reduce:transition-none", semua && "rotate-180")} />
            {semua ? "Tampilkan lebih sedikit" : `Tampilkan ${urut.length - BATAS} tagihan lainnya`}
          </Button>
        ) : <span />}
        {bukaBilling}
      </div>
      <p className="text-[11px] text-muted-foreground">Pembayaran, deposit, refund, dan kwitansi dikelola di modul Billing Kasir.</p>
    </div>
  );
}
