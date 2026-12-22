"use client";

// Area media: memutar daftar video perangkat ini bergantian; tanpa video → info layanan. Elemen ini
// tidak dipasang ulang saat susunan layar berganti landscape ⇄ potret, jadi video tidak terputus.

import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import type { IsiVideo } from "@/lib/antrean/display/aturDisplayStore";
import { isiVideo, type VideoDisplay } from "@/lib/antrean/display/videoStore";
import { cn } from "@/lib/ui/utils";
import { InfoBoard } from "./InfoBoard";
import css from "./display.module.css";

/** Volume video saat nomor sedang diumumkan. */
const VOLUME_REDAM = 0.12;

/** Daftar putar: video aktif bergantian; yang gagal diputar dilewati. */
export function useDaftarPutar(daftar: VideoDisplay[]) {
  const [id, setId] = useState<string | null>(null);
  const [gagal, setGagal] = useState<readonly string[]>([]);
  const layak = daftar.filter((v) => v.aktif && !gagal.includes(v.id));
  const i = Math.max(0, layak.findIndex((v) => v.id === id));
  const kini: VideoDisplay | undefined = layak[i];
  const berikutnya = layak[(i + 1) % layak.length]?.id ?? null;
  return {
    kini,
    tunggal: layak.length === 1,
    lanjut: () => setId(berikutnya),
    lewati: (rusak: string) => {
      setGagal((g) => (g.includes(rusak) ? g : [...g, rusak]));
      setId(berikutnya);
    },
  };
}

interface Props {
  putar: ReturnType<typeof useDaftarPutar>;
  isi: IsiVideo;
  suara: boolean;
  /** Pelankan video karena nomor sedang diumumkan. */
  redam: boolean;
  jeda: number;
  paused: boolean;
}

export function PanelMedia({ putar, isi, suara, redam, jeda, paused }: Props) {
  const { kini } = putar;
  return (
    <Card className={cn(css.media, "relative gap-0 overflow-hidden rounded-2xl p-0 shadow-none", kini && "border-0 bg-black")}>
      <section aria-label={kini ? "Video informasi rumah sakit" : "Informasi layanan"} className="absolute inset-0">
        {kini ? (
          <Pemutar key={kini.id} video={kini} putar={putar} isi={isi} suara={suara} redam={redam} paused={paused} />
        ) : (
          <InfoBoard jeda={jeda} paused={paused} />
        )}
      </section>
    </Card>
  );
}

function Pemutar({ video, putar, isi, suara, redam, paused }: Omit<Props, "jeda"> & { video: VideoDisplay }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const lewati = useRef(putar.lewati);
  useEffect(() => {
    lewati.current = putar.lewati;
  });

  useEffect(() => {
    let batal = false;
    let url: string | null = null;
    isiVideo(video.id)
      .then((blob) => {
        if (batal) return;
        if (!blob) throw new Error("isi video hilang");
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => {
        if (!batal) lewati.current(video.id);
      });
    return () => {
      batal = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [video.id]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    v.volume = redam ? VOLUME_REDAM : 1;
    v.muted = !suara;
    if (paused) {
      v.pause();
      return;
    }
    v.play().catch((e: unknown) => {
      // Browser menolak video bersuara sebelum halaman disentuh → putar tanpa suara.
      if (e instanceof DOMException && e.name === "NotAllowedError" && !v.muted) {
        v.muted = true;
        v.play().catch(() => {});
      }
    });
  }, [src, suara, redam, paused]);

  if (!src) return null;
  return (
    <video
      ref={ref}
      src={src}
      muted
      playsInline
      loop={putar.tunggal}
      onEnded={putar.lanjut}
      onError={() => putar.lewati(video.id)}
      aria-label={video.nama}
      className={cn("size-full", isi === "penuh" ? "object-cover" : "object-contain")}
    />
  );
}
