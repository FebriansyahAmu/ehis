"use client";

// ANT7 — Info layanan bergantian, tampil di area media selama belum ada video. Bisa dijeda dari
// kontrol layar.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, HeartPulse, ShieldCheck, Smartphone, Syringe, type LucideIcon } from "lucide-react";
import { PenandaHalaman } from "./JadwalPanel";

interface InfoSlide {
  icon: LucideIcon;
  title: string;
  text: string;
}

const SLIDES: InfoSlide[] = [
  { icon: HeartPulse, title: "IGD 24 jam", text: "Instalasi Gawat Darurat melayani pasien 24 jam setiap hari." },
  { icon: Smartphone, title: "Daftar lewat Mobile JKN", text: "Ambil antrean dari rumah, lalu pindai QR di loket pendaftaran." },
  { icon: Syringe, title: "Layanan vaksinasi", text: "Imunisasi anak dan dewasa tersedia di Poli Anak dan Poli Umum." },
  { icon: ShieldCheck, title: "Siapkan berkas BPJS", text: "Bawa kartu JKN aktif dan surat rujukan FKTP yang masih berlaku." },
  { icon: Clock, title: "Jam besuk pasien", text: "Siang pukul 11.00–13.00 dan sore pukul 17.00–19.00." },
];

export function InfoBoard({ jeda, paused }: { jeda: number; paused: boolean }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % SLIDES.length), jeda * 1000);
    return () => clearInterval(t);
  }, [paused, jeda]);

  const { icon: Icon, title, text } = SLIDES[idx];

  return (
    <div className="relative size-full">
      <AnimatePresence initial={false}>
        <motion.div
          key={idx}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
          className="absolute inset-0 flex flex-col justify-center gap-[0.6em] p-[calc(var(--j)*2)] text-(length:--t-besar)"
        >
          <span aria-hidden="true" className="flex size-[2em] items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <Icon className="size-[1.1em]" strokeWidth={1.5} />
          </span>
          <p className="max-w-[16em] leading-tight font-semibold text-balance">{title}</p>
          <p className="max-w-[26em] text-(length:--t-judul) leading-snug text-pretty text-muted-foreground">{text}</p>
        </motion.div>
      </AnimatePresence>
      <PenandaHalaman n={SLIDES.length} aktif={idx} className="absolute top-(--j) right-(--j) text-secondary-foreground" />
    </div>
  );
}
