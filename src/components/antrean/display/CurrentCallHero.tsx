"use client";

import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { teksUcapan } from "@/lib/antrean/display/panggilan";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { cn } from "@/lib/ui/utils";
import css from "./display.module.css";

const EASE = [0.22, 1, 0.36, 1] as const;

function teksStatus({ masihDipanggil, panggilanKe }: PanggilanDTO): string {
  if (!masihDipanggil) return "Panggilan terakhir";
  return panggilanKe > 1 ? `Panggilan ulang ke-${panggilanKe - 1}` : "Sedang dipanggil";
}

export function CurrentCallHero({ call, menunggu, memuat }: { call: PanggilanDTO | undefined; menunggu: number; memuat: boolean }) {
  const ulang = !!call?.masihDipanggil && call.panggilanKe > 1;
  return (
    <Card
      role="region"
      aria-label="Panggilan saat ini"
      className={cn(css.hero, "relative gap-0 overflow-hidden rounded-2xl border-0 bg-primary p-(--j) text-primary-foreground shadow-none")}
    >
      <p className="sr-only" aria-live="polite">
        {call && teksUcapan(call)}
      </p>
      {call && (
        <motion.div
          key={`kilau-${call.id}`}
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
          {call ? teksStatus(call) : "Panggilan"}
        </Badge>
        {menunggu > 0 && <p className="text-(length:--t-kecil) text-primary-foreground/80 tabular-nums">{menunggu} nomor menunggu</p>}
      </CardHeader>

      {call ? <Panggilan key={call.id} call={call} /> : <Kosong memuat={memuat} />}
    </Card>
  );
}

function Panggilan({ call }: { call: PanggilanDTO }) {
  return (
    <CardContent className="relative flex min-h-0 flex-1 px-0">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: EASE }}
        className={css.heroIsi}
        data-pasien={call.pasien ? "" : undefined}
      >
        <div className={css.sisi}>
          <p className="text-(length:--t-isi) text-primary-foreground/80">Nomor antrean</p>
          <p
            style={{ "--huruf": call.nomor.length } as CSSProperties}
            className={cn(css.nomor, "leading-none font-semibold tracking-[-0.03em] whitespace-nowrap tabular-nums")}
          >
            {call.nomor}
          </p>
          {call.pasien && (
            <p
              style={{ "--huruf": call.pasien.length } as CSSProperties}
              className={cn(css.pasien, "mt-[0.2em] line-clamp-2 leading-tight font-semibold text-balance")}
            >
              {call.pasien}
            </p>
          )}
        </div>
        <Separator className={cn(css.pisah, "bg-primary-foreground/25")} />
        <div className={css.sisi}>
          <p className="text-(length:--t-isi) text-primary-foreground/80">Silakan menuju</p>
          <p className={cn(css.loket, "leading-tight font-medium text-balance")}>{call.tujuan}</p>
          {call.poli && <p className="mt-[0.3em] text-(length:--t-isi) text-balance text-primary-foreground/80">Tujuan {call.poli}</p>}
          {call.dokter && (
            <p className="mt-[0.3em] line-clamp-2 text-(length:--t-judul) text-balance text-primary-foreground/80">{call.dokter}</p>
          )}
        </div>
      </motion.div>
    </CardContent>
  );
}

function Kosong({ memuat }: { memuat: boolean }) {
  return (
    <CardContent className="flex flex-1 flex-col items-center justify-center gap-2 px-0 text-center">
      <p className="text-(length:--t-besar) font-medium">{memuat ? "Memuat panggilan" : "Belum ada panggilan"}</p>
      <p className="text-(length:--t-isi) text-primary-foreground/80">Nomor yang dipanggil akan tampil di sini</p>
    </CardContent>
  );
}
