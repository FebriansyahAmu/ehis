"use client";

// ANT7 — Teks berjalan di kaki layar. Geser hanya bila pengguna tidak meminta gerak dikurangi;
// bila dikurangi, pesan berganti satu per satu dengan pudar. Bisa dijeda dari kontrol layar.

import { Fragment, useEffect, useMemo, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";
import css from "./display.module.css";

export function pesanBawaan(namaRs: string): string[] {
  return [
    `Selamat datang di ${namaRs}`,
    "Perhatikan nomor antrean Anda pada layar",
    "Pasien BPJS harap menyiapkan kartu JKN dan surat rujukan",
    "Dilarang merokok di area rumah sakit",
    "Jaga kebersihan dan gunakan masker bila perlu",
  ];
}

export function DisplayTicker({ namaRs, pesan: kustom, paused }: { namaRs: string; pesan: string[]; paused: boolean }) {
  const reduce = useReducedMotion();
  const pesan = useMemo(() => (kustom.length > 0 ? kustom : pesanBawaan(namaRs)), [kustom, namaRs]);
  // Kecepatan baca tetap berapa pun panjang teksnya.
  const lama = Math.max(24, Math.round(pesan.join("").length * 0.24));

  const salinan = (hidden: boolean) => (
    <span aria-hidden={hidden || undefined} className="flex min-w-[100cqw] shrink-0 items-center justify-around gap-[2em] pr-[2em]">
      {pesan.map((m, i) => (
        <Fragment key={i}>
          <span>{m}</span>
          <span aria-hidden="true" className="size-[0.35em] rounded-full bg-border" />
        </Fragment>
      ))}
    </span>
  );

  return (
    <footer className="flex shrink-0 items-center gap-[1em] overflow-hidden rounded-2xl border border-border bg-card p-[0.45em] text-(length:--t-isi) text-muted-foreground">
      <Badge variant="secondary" className="gap-[0.4em] rounded-xl px-[0.9em] py-[0.25em] text-(length:--t-kecil) [&>svg]:size-[1.2em]">
        <Info aria-hidden="true" />
        Info
      </Badge>
      <div className="@container relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_3%,#000_97%,transparent)]">
        {reduce ? (
          <PesanBergilir pesan={pesan} paused={paused} />
        ) : (
          <div
            className={cn(css.berjalan, "flex w-max whitespace-nowrap")}
            style={{ "--lama": `${lama}s`, animationPlayState: paused ? "paused" : "running" } as CSSProperties}
          >
            {salinan(false)}
            {salinan(true)}
          </div>
        )}
      </div>
    </footer>
  );
}

function PesanBergilir({ pesan, paused }: { pesan: string[]; paused: boolean }) {
  const [i, setI] = useState(0);
  const ke = i % pesan.length;

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((n) => n + 1), 6000);
    return () => clearInterval(t);
  }, [paused]);

  return (
    <div className="grid">
      <AnimatePresence initial={false}>
        <motion.p
          key={ke}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="col-start-1 row-start-1 truncate"
        >
          {pesan[ke]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
