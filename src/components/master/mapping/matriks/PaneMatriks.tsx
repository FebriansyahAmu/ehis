import { useMemo } from "react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import type { JenisBaris } from "@/lib/master/matriks/jenis";
import { hanyaJenis } from "@/lib/master/matriks/tampilan";
import { IsiMatriks } from "./IsiMatriks";
import { KerangkaMatriks } from "./KeadaanMatriks";
import { SebutanContext, type SebutanMatriks } from "./sebutan";
import type { useMatriks } from "./useMatriks";

interface Props {
  muatan: ReturnType<typeof useMatriks>;
  sebutan: SebutanMatriks;
  jenis?: JenisBaris;
}

export function PaneMatriks({ muatan, sebutan, jenis }: Props) {
  const { matriks, galat, muat, terakhir, ...aksi } = muatan;
  const tampil = useMemo(() => matriks && (jenis ? { ...matriks, ...hanyaJenis(matriks, jenis) } : matriks), [matriks, jenis]);

  return (
    <SebutanContext value={sebutan}>
      <div data-accent="emerald" className="flex min-w-0 flex-1 flex-col gap-3 pb-6 text-foreground pas-layar:min-h-0 pas-layar:pb-0">
        <GalatMuatan sebutan={sebutan.judul} adaData={tampil !== null} galat={galat} onUlang={() => void muat()} />
        {tampil ? (
          <IsiMatriks matriks={tampil} terakhir={!jenis || terakhir?.jenis === jenis ? terakhir : null} {...aksi} />
        ) : (
          !galat && <KerangkaMatriks judul={sebutan.judul} />
        )}
      </div>
    </SebutanContext>
  );
}
