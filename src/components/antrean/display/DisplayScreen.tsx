"use client";

// ANT7 — Display antrean (layar TV ruang tunggu, satu layar penuh): panggilan utama, area video
// (susunan mengikuti orientasi videonya), panggilan sebelumnya, jadwal dokter bergantian, dan teks
// berjalan. Tema & pengaturan tersimpan per perangkat. Nomor saja, nama pasien tidak ditampilkan.

import { useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { useAntreanStore, seedAntrean } from "@/lib/antrean/antreanStore";
import { buildSeedAntrean } from "@/lib/antrean/antreanSeed";
import { useAturanDisplay } from "@/lib/antrean/display/aturDisplayStore";
import { orientasi } from "@/lib/antrean/display/susunan";
import { useVideoDisplay } from "@/lib/antrean/display/videoStore";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import { useLoketStore } from "@/lib/antrean/loketStore";
import { usePosStore } from "@/lib/antrean/posStore";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { cn } from "@/lib/ui/utils";
import { useFullscreen } from "../apm/useFullscreen";
import { AturDisplaySheet } from "./AturDisplaySheet";
import { CurrentCallHero } from "./CurrentCallHero";
import { DisplayTicker } from "./DisplayTicker";
import { JadwalPanel } from "./JadwalPanel";
import { KepalaDisplay } from "./KepalaDisplay";
import { PanelMedia, useDaftarPutar } from "./PanelMedia";
import { RecentCallsList } from "./RecentCallsList";
import { buildCalls, callSignature, useAnnouncer, useIdle, useLayarMenyala, type DisplayCall } from "./displayShared";
import { TEMA_TOKENS, useDisplayTema } from "./displayTema";
import css from "./display.module.css";

const LAMA_CONTOH = 10_000;

/** "A-07" → "A 7", "JAN-03" → "J A N 3": huruf dieja, nol di depan tidak dibaca. */
function spellNomor(nomor: string): string {
  const [awalan, angka = ""] = nomor.split("-");
  return `${[...awalan].join(" ")} ${Number(angka)}`;
}

export default function DisplayScreen() {
  const antrean = useAntreanStore();
  const loket = useLoketStore();
  const daftarPos = usePosStore();
  const aturan = useAturanDisplay();
  const video = useVideoDisplay();
  const rs = useRsProfil();
  const idle = useIdle(3000);
  const [tema, setTema] = useDisplayTema();
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  useLayarMenyala();

  const [sound, setSound] = useState(false);
  const [paused, setPaused] = useState(false);
  const [atur, setAtur] = useState(false);
  const [contoh, setContoh] = useState<DisplayCall | null>(null);
  const { umumkan, bicara } = useAnnouncer(sound);
  const putar = useDaftarPutar(video.daftar);

  useEffect(() => {
    seedAntrean(buildSeedAntrean());
  }, []);

  const nyata = useMemo(() => buildCalls(antrean.byKode, loket.panggilan, daftarPos), [antrean.byKode, loket.panggilan, daftarPos]);
  const menunggu = useMemo(() => Object.values(antrean.byKode).filter((r) => r.status === "MenungguAdmisi").length, [antrean.byKode]);
  // Panggilan nyata yang lebih baru selalu mengalahkan contoh dari panel pengaturan.
  const calls = contoh && contoh.calledAt > (nyata[0]?.calledAt ?? 0) ? [contoh, ...nyata] : nyata;
  const hero = calls[0];
  const sig = callSignature(hero);
  const announceText = hero ? `Nomor antrean ${spellNomor(hero.nomorAntrean)}. Menuju ${hero.loket}.` : "";

  // Umumkan hanya panggilan yang lebih baru. Saat pasien di panel utama selesai dilayani, panggilan
  // lama naik kembali ke panel itu dan tidak boleh diumumkan ulang.
  const terakhirDiumumkan = useRef(0);
  const calledAt = hero?.calledAt ?? 0;
  useEffect(() => {
    if (calledAt <= terakhirDiumumkan.current) return;
    terakhirDiumumkan.current = calledAt;
    umumkan(announceText);
  }, [calledAt, announceText, umumkan]);

  useEffect(() => {
    if (!contoh) return;
    const t = setTimeout(() => setContoh(null), LAMA_CONTOH);
    return () => clearTimeout(t);
  }, [contoh]);

  function panggilContoh() {
    const pos = daftarPos[0];
    const l = pos?.loket[0];
    const now = Date.now();
    setAtur(false);
    setContoh({
      kodebooking: `contoh-${now}`,
      nomorAntrean: formatNomor(l?.huruf ?? "A", 0),
      poli: "contoh panggilan",
      loket: l?.nama ?? "Loket Pendaftaran",
      pos: l ? pos.nama : "",
      calledAt: now,
      recalls: 0,
    });
  }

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
          diam={idle && !atur}
          suara={sound}
          onSuara={() => setSound((s) => !s)}
          paused={paused}
          onPaused={() => setPaused((p) => !p)}
          tema={tema}
          onTema={() => setTema(tema === "terang" ? "gelap" : "terang")}
          penuh={isFullscreen}
          onPenuh={toggleFullscreen}
          onAtur={() => setAtur(true)}
        />

        <main className={css.kisi} data-bentuk={bentuk} data-jadwal={aturan.jadwal ? "ya" : "tidak"}>
          <CurrentCallHero call={hero} signature={sig} announceText={announceText} menunggu={menunggu} />
          <PanelMedia putar={putar} isi={aturan.isi} suara={aturan.suaraVideo} redam={bicara} jeda={aturan.jeda} paused={paused} />
          <RecentCallsList calls={calls.slice(1)} />
          {aturan.jadwal && <JadwalPanel berikut={aturan.berikut} jeda={aturan.jeda} paused={paused} />}
        </main>

        <DisplayTicker namaRs={rs.nama} pesan={aturan.pesan} paused={paused} />
      </div>

      <AturDisplaySheet open={atur} onOpenChange={setAtur} aturan={aturan} video={video} suara={sound} onSuara={setSound} onContoh={panggilContoh} />
    </MotionConfig>
  );
}
