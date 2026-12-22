"use client";

import { useEffect, useMemo, useState } from "react";
import { MotionConfig } from "framer-motion";
import { ubahAturan, useAturanDisplay } from "@/lib/antrean/display/aturDisplayStore";
import {
  JUDUL_TAHAP,
  PANGGILAN_CONTOH,
  jumlahMenunggu,
  panggilanTampil,
  panggilanUtama,
  sesuaiTahap,
} from "@/lib/antrean/display/panggilan";
import { orientasi } from "@/lib/antrean/display/susunan";
import { useVideoDisplay } from "@/lib/antrean/display/videoStore";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import type { PanggilanDTO } from "@/lib/schemas/antrean/display";
import { cn } from "@/lib/ui/utils";
import { useFullscreen } from "../apm/useFullscreen";
import { AturDisplaySheet } from "./AturDisplaySheet";
import { CurrentCallHero } from "./CurrentCallHero";
import { DisplayTicker } from "./DisplayTicker";
import { JadwalPanel } from "./JadwalPanel";
import { KepalaDisplay } from "./KepalaDisplay";
import { PanelMedia, useDaftarPutar } from "./PanelMedia";
import { RecentCallsList } from "./RecentCallsList";
import { StatusLayar } from "./StatusLayar";
import { useIdle, useLayarMenyala } from "./displayShared";
import { TEMA_TOKENS, useDisplayTema } from "./displayTema";
import { usePengumuman } from "./usePengumuman";
import { useSiaranDisplay } from "./useSiaranDisplay";
import css from "./display.module.css";

const LAMA_CONTOH_MS = 10_000;

export default function DisplayScreen() {
  const aturan = useAturanDisplay();
  const { tahap, suaraPanggilan } = aturan;
  const video = useVideoDisplay();
  const rs = useRsProfil();
  const idle = useIdle(3000);
  const [tema, setTema] = useDisplayTema();
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  useLayarMenyala();

  const [paused, setPaused] = useState(false);
  const [atur, setAtur] = useState(false);
  const [contoh, setContoh] = useState<PanggilanDTO | null>(null);
  const putar = useDaftarPutar(video.daftar);
  const pengumuman = usePengumuman(suaraPanggilan);

  const { isi, putus } = useSiaranDisplay((baru) => {
    const milikLayar = baru.filter((p) => sesuaiTahap(tahap, p.tahap));
    if (milikLayar.length === 0) return;
    setContoh(null);
    if (suaraPanggilan) pengumuman.umumkan(milikLayar);
  });

  useEffect(() => {
    if (!contoh) return;
    const t = setTimeout(() => setContoh(null), LAMA_CONTOH_MS);
    return () => clearTimeout(t);
  }, [contoh]);

  const panggilan = useMemo(() => panggilanTampil(isi?.panggilan ?? [], tahap), [isi, tahap]);
  const { kini } = pengumuman;
  const hero = kini ?? contoh ?? panggilanUtama(panggilan);
  const sebelumnya = panggilan.filter((p) => p.id !== hero?.id && (!kini || p.dipanggilAt <= kini.dipanggilAt));

  function tampilkanContoh() {
    const panggilanContoh = { ...PANGGILAN_CONTOH, dipanggilAt: new Date().toISOString() };
    setAtur(false);
    setContoh(panggilanContoh);
    if (suaraPanggilan) pengumuman.umumkan([panggilanContoh]);
  }

  const ubahSuara = (nyala: boolean) => ubahAturan({ suaraPanggilan: nyala });
  const bentuk = aturan.bentuk !== "otomatis" ? aturan.bentuk : putar.kini ? orientasi(putar.kini.lebar, putar.kini.tinggi) : "landscape";

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-accent="teal"
        data-theme={tema === "gelap" ? "dark" : undefined}
        style={TEMA_TOKENS[tema]}
        className={cn(css.layar, "bg-background text-foreground transition-colors duration-500", idle && !atur && "cursor-none")}
      >
        <KepalaDisplay
          judul={JUDUL_TAHAP[tahap]}
          diam={idle && !atur}
          suara={suaraPanggilan}
          onSuara={() => ubahSuara(!suaraPanggilan)}
          paused={paused}
          onPaused={() => setPaused((p) => !p)}
          tema={tema}
          onTema={() => setTema(tema === "terang" ? "gelap" : "terang")}
          penuh={isFullscreen}
          onPenuh={toggleFullscreen}
          onAtur={() => setAtur(true)}
        />
        <StatusLayar putus={putus} terkunci={pengumuman.terkunci} />

        <main className={css.kisi} data-bentuk={bentuk} data-jadwal={aturan.jadwal ? "ya" : "tidak"}>
          <CurrentCallHero call={hero} menunggu={isi ? jumlahMenunggu(isi.menunggu, tahap) : 0} memuat={!isi} />
          <PanelMedia
            putar={putar}
            isi={aturan.isi}
            suara={aturan.suaraVideo}
            redam={kini !== null}
            jeda={aturan.jeda}
            paused={paused}
          />
          <RecentCallsList calls={sebelumnya} />
          {aturan.jadwal && <JadwalPanel berikut={aturan.berikut} jeda={aturan.jeda} paused={paused} />}
        </main>

        <DisplayTicker namaRs={rs.nama} pesan={aturan.pesan} paused={paused} />
      </div>

      <AturDisplaySheet
        open={atur}
        onOpenChange={setAtur}
        aturan={aturan}
        video={video}
        sumberSuara={pengumuman.sumber}
        onSuara={ubahSuara}
        onContoh={tampilkanContoh}
      />
    </MotionConfig>
  );
}
