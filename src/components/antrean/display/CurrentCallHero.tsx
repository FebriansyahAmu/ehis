"use client";

// ANT7 — Panggilan utama: nomor sangat besar + loket tujuan. Satu-satunya panel berwarna di layar,
// jadi mata langsung menuju ke sini. Panggilan ulang ditandai lencana kuning bertuliskan
// "Panggilan ulang". Nama pasien tidak ditampilkan (layar publik).

import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/ui/utils";
import type { DisplayCall } from "./displayShared";
import css from "./display.module.css";

const EASE = [0.22, 1, 0.36, 1] as const;

export function CurrentCallHero({
  call,
  signature,
  announceText,
  menunggu,
}: {
  call: DisplayCall | undefined;
  signature: string;
  announceText: string;
  /** Jumlah nomor yang belum dipanggil loket. */
  menunggu: number;
}) {
  const ulang = (call?.recalls ?? 0) > 0;
  return (
    <Card
      role="region"
      aria-label="Panggilan saat ini"
      className={cn(css.hero, "relative gap-0 overflow-hidden rounded-2xl border-0 bg-primary p-(--j) text-primary-foreground shadow-none")}
    >
      <p className="sr-only" aria-live="polite">
        {announceText}
      </p>
      {call && (
        <motion.div
          key={`kilau-${signature}`}
          aria-hidden="true"
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 1.8, ease: "easeOut" }}
          className="pointer-events-none absolute inset-0 bg-white"
        />
      )}

      <CardHeader className="relative flex flex-wrap items-center justify-between gap-2 px-0">
        <Badge
          className={cn(
            "px-[0.9em] py-[0.3em] text-(length:--t-kecil)",
            ulang ? "bg-amber-300 text-amber-950" : "bg-primary-foreground/12 text-primary-foreground",
          )}
        >
          {!call ? "Panggilan loket" : ulang ? `Panggilan ulang ke-${call.recalls}` : "Sedang dipanggil"}
        </Badge>
        {menunggu > 0 && <p className="text-(length:--t-kecil) text-primary-foreground/80 tabular-nums">{menunggu} nomor menunggu</p>}
      </CardHeader>

      {call ? <Panggilan key={signature} call={call} /> : <Kosong />}
    </Card>
  );
}

function Panggilan({ call }: { call: DisplayCall }) {
  return (
    <CardContent className="relative flex min-h-0 flex-1 px-0">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: EASE }}
        className={css.heroIsi}
      >
        <div>
          <p className="text-(length:--t-isi) text-primary-foreground/80">Nomor antrean</p>
          <p
            style={{ "--huruf": call.nomorAntrean.length } as CSSProperties}
            className={cn(css.nomor, "leading-none font-semibold tracking-[-0.03em] whitespace-nowrap tabular-nums")}
          >
            {call.nomorAntrean}
          </p>
        </div>
        <Separator className={cn(css.pisah, "bg-primary-foreground/25")} />
        <div className="min-w-0">
          <p className="text-(length:--t-isi) text-primary-foreground/80">Silakan menuju</p>
          <p className={cn(css.loket, "leading-tight font-medium text-balance")}>{call.loket}</p>
          <p className="mt-[0.3em] text-(length:--t-isi) text-balance text-primary-foreground/80">Tujuan {call.poli}</p>
        </div>
      </motion.div>
    </CardContent>
  );
}

function Kosong() {
  return (
    <CardContent className="flex flex-1 flex-col items-center justify-center gap-2 px-0 text-center">
      <p className="text-(length:--t-besar) font-medium">Belum ada panggilan</p>
      <p className="text-(length:--t-isi) text-primary-foreground/80">Nomor yang dipanggil akan tampil di sini</p>
    </CardContent>
  );
}
