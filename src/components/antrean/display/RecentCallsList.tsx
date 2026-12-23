"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemTitle } from "@/components/ui/item";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { cn } from "@/lib/ui/utils";
import { useKisi } from "./displayShared";
import css from "./display.module.css";

const EASE = [0.22, 1, 0.36, 1] as const;

export function RecentCallsList({ calls }: { calls: PanggilanDTO[] }) {
  const berNama = calls.some((c) => c.pasien);
  const [ref, kisi] = useKisi({ kolomMin: berNama ? 17 : 13, barisMin: berNama ? 3.4 : 2.7, celah: 0.5 });
  const tampil = kisi ? calls.slice(0, kisi.kolom * kisi.baris) : [];
  return (
    <Card role="region" aria-labelledby="sebelumnya-judul" className={cn(css.riwayat, "gap-[calc(var(--j)*0.6)] rounded-2xl p-(--j) shadow-none")}>
      <CardHeader className="block px-0">
        <CardTitle className="text-(length:--t-judul) leading-tight">
          <h2 id="sebelumnya-judul">Panggilan sebelumnya</h2>
        </CardTitle>
      </CardHeader>
      <CardContent ref={ref} className="relative min-h-0 flex-1 px-0 text-(length:--t-isi)">
        {calls.length === 0 ? (
          <p className="absolute inset-0 flex items-center justify-center text-center text-muted-foreground">Belum ada panggilan sebelumnya</p>
        ) : (
          <ul
            className="absolute inset-0 grid gap-[0.5em]"
            style={kisi ? { gridTemplateColumns: `repeat(${kisi.kolom}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${kisi.baris}, minmax(0, 1fr))` } : undefined}
          >
            <AnimatePresence initial={false} mode="popLayout">
              {tampil.map((c) => (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: EASE }}
                  className="min-w-0"
                >
                  <Item className="h-full flex-nowrap gap-[0.6em] rounded-xl bg-muted px-[0.8em] py-0">
                    <ItemContent className="flex-none">
                      <ItemTitle className="text-(length:--t-besar) leading-none font-semibold tracking-tight tabular-nums">{c.nomor}</ItemTitle>
                    </ItemContent>
                    {c.pasien ? (
                      <div className="min-w-0 flex-1 leading-snug">
                        <p className="truncate text-(length:--t-isi) font-medium">{c.pasien}</p>
                        <p className="truncate text-(length:--t-kecil) text-muted-foreground">{c.tujuan}</p>
                      </div>
                    ) : (
                      <ItemActions className="ml-auto block min-w-0 truncate text-(length:--t-isi) text-muted-foreground">
                        {c.tujuan}
                      </ItemActions>
                    )}
                  </Item>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
