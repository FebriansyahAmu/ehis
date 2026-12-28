"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { berlakuDi } from "@/lib/master/matriks/jenis";
import { hitungSel, type Peta } from "@/lib/master/matriks/peta";
import { terbukaAwal, type KelompokBaris } from "@/lib/master/matriks/tampilan";
import { cn } from "@/lib/ui/utils";
import { kapital, useSebutan } from "../sebutan";
import type { RuanganMatriks } from "../useMatriks";
import type { UbahMatriks } from "./BarisMatriks";
import { KOLOM_LAPANG, ukuranMatriks } from "./gaya";
import { KakiMatriks } from "./KakiMatriks";
import { KelompokMatriks } from "./KelompokMatriks";
import { KepalaMatriks } from "./KepalaMatriks";
import { useNavigasiSel } from "./useNavigasiSel";

interface Props {
  kelompok: readonly KelompokBaris[];
  ruangan: readonly RuanganMatriks[];
  peta: Peta;
  saringan: string;
  onUbah?: UbahMatriks;
}

export function TabelMatriks({ kelompok, ruangan, peta, saringan, onUbah }: Props) {
  const wadah = useRef<HTMLDivElement>(null);
  const navigasi = useNavigasiSel();
  const sebutan = useSebutan();
  const lapang = ruangan.length <= KOLOM_LAPANG;
  const menyaring = saringan !== "";
  const [dibuka, setDibuka] = useState<Record<string, boolean>>({});
  const baris = useMemo(() => kelompok.flatMap((k) => k.baris), [kelompok]);
  const bawaan = useMemo(() => terbukaAwal(kelompok), [kelompok]);
  const hitungan = useMemo(() => new Map(ruangan.map((r) => [r.id, hitungSel(peta, baris, [r])])), [ruangan, peta, baris]);
  const adaTakBerlaku = kelompok.some((k) => ruangan.some((r) => !berlakuDi(k.jenis, r.tipe)));
  const ukuran = { "--jumlah-kolom": ruangan.length } as CSSProperties;

  useEffect(() => {
    wadah.current?.scrollTo({ top: 0 });
  }, [saringan]);

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div
        ref={wadah}
        role="region"
        aria-label={`Matriks ${sebutan.baris} per ${sebutan.ruangan}, bisa digulir`}
        tabIndex={0}
        style={ukuran}
        className={cn(
          "relative max-h-[min(80dvh,36rem)] min-h-64 flex-auto scroll-pt-(--tinggi-lengket) scroll-pl-(--lebar-nama) overflow-auto overscroll-x-contain outline-none [--lebar-nama:11rem] [container-type:scroll-state] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @3xl:[--lebar-nama:17rem] pas-layar:max-h-none pas-layar:min-h-0 pas-layar:flex-1",
          ukuranMatriks(lapang),
        )}
      >
        <table
          {...navigasi}
          role="grid"
          aria-label={`${kapital(sebutan.baris)} per ${sebutan.ruangan}`}
          aria-readonly={!onUbah || undefined}
          className="w-full min-w-[calc(var(--lebar-nama)+var(--jumlah-kolom)*var(--lebar-kolom))] table-fixed border-separate border-spacing-0"
        >
          <colgroup>
            <col className={lapang ? undefined : "w-(--lebar-nama)"} />
            {ruangan.map((r) => (
              <col key={r.id} data-ruang={r.id} className="w-(--lebar-kolom) data-sorot:bg-slate-100/80" />
            ))}
            {!lapang && <col />}
          </colgroup>
          <KepalaMatriks lapang={lapang} ruangan={ruangan} baris={baris} peta={peta} hitungan={hitungan} onUbah={onUbah} />
          {kelompok.map((k) => {
            const kunci = `${menyaring}-${k.kategori}`;
            return (
              <KelompokMatriks
                key={k.kategori}
                lapang={lapang}
                kelompok={k}
                ruangan={ruangan}
                peta={peta}
                terbuka={dibuka[kunci] ?? (menyaring || bawaan.has(k.kategori))}
                onBuka={(terbuka) => setDibuka((lama) => ({ ...lama, [kunci]: terbuka }))}
                onUbah={onUbah}
              />
            );
          })}
        </table>
      </div>
      <KakiMatriks bisaUbah={onUbah !== undefined} adaTakBerlaku={adaTakBerlaku} />
    </div>
  );
}
