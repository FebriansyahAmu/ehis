"use client";

import { useLayoutEffect, useRef, type SyntheticEvent } from "react";
import { cn } from "@/lib/ui/utils";
import { useLayarMenyala } from "../display/displayShared";
import type { NamaLayar } from "./apmState";
import { DialogDiam } from "./DialogDiam";
import { KepalaApm } from "./KepalaApm";
import { LangkahApm } from "./LangkahApm";
import type { PilihanAwal } from "./layar/Beranda";
import { LayarAktif } from "./LayarAktif";
import { MenuPetugas } from "./MenuPetugas";
import { PapanKetikProvider } from "./papan/konteks";
import { Memproses, PesanGalat } from "./StatusPermintaan";
import { useAnjungan } from "./useAnjungan";
import { useDiam } from "./useDiam";
import { useFullscreen } from "./useFullscreen";

const BATAS_DIAM = 60_000;
const HITUNG_DIAM = 20;
const JEDA_SENTUH = 400;
const TANPA_BATAS_DIAM: readonly NamaLayar[] = ["beranda", "tiket"];

function useTahanSentuhanGanda(layar: NamaLayar) {
  const berpindah = useRef(0);
  useLayoutEffect(() => {
    berpindah.current = performance.now();
  }, [layar]);
  return (e: SyntheticEvent) => {
    if (performance.now() - berpindah.current > JEDA_SENTUH) return;
    e.preventDefault();
    e.stopPropagation();
  };
}

export default function ApmKioskPage() {
  const anjungan = useAnjungan();
  const { s, kirim, bukaPasienBaru } = anjungan;
  const layarPenuh = useFullscreen();
  const tahan = useTahanSentuhanGanda(s.layar);
  useLayarMenyala();

  const ulang = () => kirim({ type: "ulang" });
  const { sisa, lanjut } = useDiam({
    aktif: !s.sibuk && !TANPA_BATAS_DIAM.includes(s.layar),
    batas: BATAS_DIAM,
    hitung: HITUNG_DIAM,
    onHabis: ulang,
  });

  const mulai = (layar: PilihanAwal) => {
    layarPenuh.enter();
    if (layar === "baru") void bukaPasienBaru();
    else kirim({ type: "ke", layar });
  };

  return (
    <PapanKetikProvider>
      <div data-accent="teal" className="@container relative flex h-full flex-col bg-slate-50 text-foreground">
        <KepalaApm>{s.layar === "beranda" && <MenuPetugas layarPenuh={layarPenuh} />}</KepalaApm>
        <LangkahApm state={s} onKe={(layar) => kirim({ type: "ke", layar, arah: "mundur" })} />
        <PesanGalat pesan={s.galat?.pesan} />
        <main
          aria-busy={s.sibuk}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          onClickCapture={tahan}
          onPointerDownCapture={tahan}
        >
          <div
            key={s.layar}
            className={cn(
              "flex min-h-0 flex-1 animate-in flex-col duration-300 ease-out fade-in-0 motion-reduce:animate-none",
              s.arah === "maju" ? "slide-in-from-right-6" : "slide-in-from-left-6",
            )}
          >
            <LayarAktif anjungan={anjungan} onMulai={mulai} onUlang={ulang} />
          </div>
        </main>
        <Memproses aktif={s.sibuk} />
      </div>
      <DialogDiam sisa={sisa} onLanjut={lanjut} onSelesai={ulang} />
    </PapanKetikProvider>
  );
}
