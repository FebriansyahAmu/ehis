"use client";

// Jadwal dokter bergantian: hari ini (yang sedang praktik di depan), lalu hari praktik berikutnya.
// Jumlah dokter per halaman mengikuti ruang yang ada. Sumber = Master Jadwal Dokter.

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { halamanJadwal, hariTampil, type BarisPraktik, type StatusPraktik } from "@/lib/antrean/display/jadwalDisplay";
import { getPoli } from "@/lib/antrean/onsiteMock";
import { useJadwalDokter } from "@/lib/master/jadwalDokterStore";
import { cn } from "@/lib/ui/utils";
import { POLI_IKON } from "../apm/poliIkon";
import { useKisi, useWaktu } from "./displayShared";
import css from "./display.module.css";

const STATUS: Record<StatusPraktik, { teks: string; varian: "default" | "outline" }> = {
  berlangsung: { teks: "Sedang praktik", varian: "default" },
  akan: { teks: "Belum mulai", varian: "outline" },
  selesai: { teks: "Selesai", varian: "outline" },
};

const jamTeks = (jam: string) => jam.replace(":", ".");

export function JadwalPanel({ berikut, jeda, paused }: { berikut: boolean; jeda: number; paused: boolean }) {
  const jadwal = useJadwalDokter();
  const kini = useWaktu(60_000);
  const [ref, kisi] = useKisi({ kolomMin: 15, barisMin: 4.5, celah: 0.6 });
  const [ke, setKe] = useState(0);

  const halaman = useMemo(
    () => (kini && kisi ? halamanJadwal(hariTampil(jadwal, kini, berikut), kisi.kolom * kisi.baris) : []),
    [jadwal, kini, kisi, berikut],
  );
  const n = halaman.length;
  const i = n > 0 ? ke % n : 0;
  const hal = halaman[i];

  useEffect(() => {
    if (paused || n < 2) return;
    const t = setTimeout(() => setKe((i + 1) % n), jeda * 1000);
    return () => clearTimeout(t);
  }, [paused, n, i, jeda]);

  return (
    <Card
      role="region"
      aria-labelledby="jadwal-judul"
      aria-roledescription="korsel"
      className={cn(css.jadwal, "gap-[calc(var(--j)*0.6)] rounded-2xl p-(--j) shadow-none")}
    >
      <CardHeader className="flex flex-wrap items-baseline gap-x-[0.8em] gap-y-1 px-0">
        <CardTitle className="text-(length:--t-judul) leading-tight">
          <h2 id="jadwal-judul">Jadwal dokter</h2>
        </CardTitle>
        {hal && (
          <CardDescription className="text-(length:--t-isi) leading-tight">
            {hal.hari.label}, {hal.hari.tanggal.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" }).replace(",", "")}
          </CardDescription>
        )}
        {n > 1 && (
          <CardAction className="ml-auto self-center">
            <PenandaHalaman n={n} aktif={i} className="text-secondary-foreground" />
          </CardAction>
        )}
      </CardHeader>

      <CardContent ref={ref} className="relative min-h-0 flex-1 overflow-hidden px-0 text-(length:--t-isi)">
        <AnimatePresence initial={false}>
          {hal && kisi && (
            <motion.ul
              key={hal.kunci}
              role="group"
              aria-roledescription="halaman"
              aria-label={`Halaman ${i + 1} dari ${n}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: "easeInOut" }}
              className="absolute inset-0 grid gap-[0.5em]"
              style={{ gridTemplateColumns: `repeat(${kisi.kolom}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${kisi.baris}, minmax(0, 1fr))` }}
            >
              {hal.baris.map((b) => (
                <KartuDokter key={b.kunci} b={b} />
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
        {kini && kisi && n === 0 && (
          <p className="absolute inset-0 flex items-center justify-center text-center text-muted-foreground">Belum ada jadwal praktik pekan ini</p>
        )}
      </CardContent>
    </Card>
  );
}

function KartuDokter({ b }: { b: BarisPraktik }) {
  const Ikon = POLI_IKON[getPoli(b.poliKode)?.icon ?? "stethoscope"];
  return (
    <Item asChild className="min-w-0 flex-nowrap gap-[0.7em] overflow-hidden rounded-xl bg-muted px-[0.8em] py-0 text-(length:--t-isi)">
      <li className={cn(b.status === "selesai" && "text-muted-foreground")}>
        <ItemMedia
          aria-hidden="true"
          className="size-[2.5em] rounded-xl bg-secondary text-secondary-foreground group-has-[[data-slot=item-description]]/item:translate-y-0 group-has-[[data-slot=item-description]]/item:self-center"
        >
          <Ikon className="size-[1.35em] stroke-[1.5]" />
        </ItemMedia>
        <ItemContent className="min-w-0 gap-0">
          <ItemTitle className="block w-full truncate text-(length:--t-isi) leading-snug">{b.dokterNama}</ItemTitle>
          <ItemDescription className="line-clamp-1 text-(length:--t-kecil) leading-snug">{b.poliNama}</ItemDescription>
          <p className="flex items-center gap-[0.6em] text-(length:--t-kecil) leading-snug">
            <span className="whitespace-nowrap tabular-nums">
              {jamTeks(b.jamMulai)}–{jamTeks(b.jamSelesai)}
            </span>
            {b.status && (
              <Badge variant={STATUS[b.status].varian} className={cn("block min-w-0 shrink truncate px-[0.6em] py-0 text-[0.86em] leading-[1.6]", b.status === "selesai" && "font-normal text-muted-foreground")}>
                {STATUS[b.status].teks}
              </Badge>
            )}
          </p>
        </ItemContent>
      </li>
    </Item>
  );
}

/** Penanda posisi halaman; yang aktif lebih panjang, bukan hanya lebih terang. */
export function PenandaHalaman({ n, aktif, className }: { n: number; aktif: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex items-center gap-[0.35em] text-(length:--t-isi)", className)}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={cn("h-[0.35em] rounded-full bg-current transition-[width,opacity] duration-500", i === aktif ? "w-[1.6em]" : "w-[0.35em] opacity-50")} />
      ))}
    </span>
  );
}
