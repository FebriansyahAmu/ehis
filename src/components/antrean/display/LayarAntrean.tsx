"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { useAturanDisplay, type AturanStore } from "@/lib/antrean/display/aturDisplayStore";
import {
  jumlahMenunggu,
  panggilanTampil,
  panggilanUtama,
  sesuaiTahap,
  type TahapTampil,
} from "@/lib/antrean/display/panggilan";
import type { SumberSiaran } from "@/lib/antrean/display/siaran";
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
const SEMUA_POLI: readonly string[] = [];

interface Props {
  judul: string;
  store: AturanStore;
  sumber: SumberSiaran | null;
  tahap: TahapTampil;
  poliJadwal?: readonly string[];
  catatan?: string | null;
  buatContoh: () => PanggilanDTO;
  onBukaAtur?: () => void;
  pilihanPanggilan: ReactNode;
}

export function LayarAntrean({
  judul,
  store,
  sumber,
  tahap,
  poliJadwal = SEMUA_POLI,
  catatan = null,
  buatContoh,
  onBukaAtur,
  pilihanPanggilan,
}: Props) {
  const aturan = useAturanDisplay(store);
  const { suaraPanggilan } = aturan;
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

  const { isi, putus } = useSiaranDisplay(sumber, (baru) => {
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
    const baru = buatContoh();
    setAtur(false);
    setContoh(baru);
    if (suaraPanggilan) pengumuman.umumkan([baru]);
  }

  function bukaAtur() {
    setAtur(true);
    onBukaAtur?.();
  }

  const ubahSuara = (nyala: boolean) => store.ubah({ suaraPanggilan: nyala });
  const bentukVideo = putar.kini ? orientasi(putar.kini.lebar, putar.kini.tinggi) : "landscape";
  const bentuk = aturan.bentuk === "otomatis" ? bentukVideo : aturan.bentuk;

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-accent="teal"
        data-theme={tema === "gelap" ? "dark" : undefined}
        style={TEMA_TOKENS[tema]}
        className={cn(css.layar, "bg-background text-foreground transition-colors duration-500", idle && !atur && "cursor-none")}
      >
        <KepalaDisplay
          judul={judul}
          diam={idle && !atur}
          suara={suaraPanggilan}
          onSuara={() => ubahSuara(!suaraPanggilan)}
          paused={paused}
          onPaused={() => setPaused((p) => !p)}
          tema={tema}
          onTema={() => setTema(tema === "terang" ? "gelap" : "terang")}
          penuh={isFullscreen}
          onPenuh={toggleFullscreen}
          onAtur={bukaAtur}
        />
        <StatusLayar putus={putus} terkunci={pengumuman.terkunci} catatan={catatan} />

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
          {aturan.jadwal && (
            <JadwalPanel poli={poliJadwal} berikut={aturan.berikut} jeda={aturan.jeda} paused={paused} />
          )}
        </main>

        <DisplayTicker namaRs={rs.nama} pesan={aturan.pesan} paused={paused} />
      </div>

      <AturDisplaySheet
        open={atur}
        onOpenChange={setAtur}
        aturan={aturan}
        onUbah={store.ubah}
        video={video}
        sumberSuara={pengumuman.sumber}
        onContoh={tampilkanContoh}
        pilihanPanggilan={pilihanPanggilan}
      />
    </MotionConfig>
  );
}
