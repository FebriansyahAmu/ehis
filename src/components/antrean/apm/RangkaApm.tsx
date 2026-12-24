import { useLayoutEffect, useRef, type ReactNode, type SyntheticEvent } from "react";
import { cn } from "@/lib/ui/utils";
import { useLayarMenyala } from "../display/displayShared";
import { DialogDiam } from "./DialogDiam";
import { KepalaApm } from "./KepalaApm";
import { MenuPetugas } from "./MenuPetugas";
import { PapanKetikProvider } from "./papan/konteks";
import { Memproses, PesanGalat } from "./StatusPermintaan";
import { useDiam } from "./useDiam";
import type { useFullscreen } from "./useFullscreen";
import type { Galat } from "./usePermintaan";

const BATAS_DIAM = 60_000;
const HITUNG_DIAM = 20;
const JEDA_SENTUH = 400;

export interface LayarApm<N extends string> {
  layar: N;
  arah: "maju" | "mundur";
  sibuk: boolean;
  galat: Galat | null;
}

interface Props {
  judul: string;
  state: LayarApm<string>;
  diBeranda: boolean;
  adaData: boolean;
  layarPenuh: ReturnType<typeof useFullscreen>;
  onUlang: () => void;
  langkah?: ReactNode;
  children: ReactNode;
}

function useTahanSentuhanGanda(layar: string) {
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

export function RangkaApm({ judul, state, diBeranda, adaData, layarPenuh, onUlang, langkah, children }: Props) {
  const { layar, arah, sibuk, galat } = state;
  const tahan = useTahanSentuhanGanda(layar);
  const { sisa, lanjut } = useDiam({
    aktif: adaData && !sibuk,
    batas: BATAS_DIAM,
    hitung: HITUNG_DIAM,
    onHabis: onUlang,
  });
  useLayarMenyala();

  return (
    <PapanKetikProvider>
      <div data-accent="teal" className="@container relative flex h-full flex-col bg-slate-50 text-foreground">
        <KepalaApm judul={judul}>{diBeranda && <MenuPetugas layarPenuh={layarPenuh} />}</KepalaApm>
        {langkah}
        <PesanGalat pesan={galat?.pesan} />
        <main
          aria-busy={sibuk}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          onClickCapture={tahan}
          onPointerDownCapture={tahan}
        >
          <div
            key={layar}
            className={cn(
              "flex min-h-0 flex-1 animate-in flex-col duration-300 ease-out fade-in-0 motion-reduce:animate-none",
              arah === "maju" ? "slide-in-from-right-6" : "slide-in-from-left-6",
            )}
          >
            {children}
          </div>
        </main>
        <Memproses aktif={sibuk} />
      </div>
      <DialogDiam sisa={sisa} onLanjut={lanjut} onSelesai={onUlang} />
    </PapanKetikProvider>
  );
}
