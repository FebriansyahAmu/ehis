"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { hitungSel, type Peta } from "@/lib/master/layananUnit/peta";
import { terbukaAwal, type KelompokLayanan } from "@/lib/master/layananUnit/tampilan";
import type { RuanganLayanan } from "../useMatriksLayanan";
import type { UbahMatriks } from "./BarisLayanan";
import { KakiMatriks } from "./KakiMatriks";
import { KelompokMatriks } from "./KelompokMatriks";
import { KepalaMatriks } from "./KepalaMatriks";
import { useNavigasiSel } from "./useNavigasiSel";

interface Props {
  kelompok: readonly KelompokLayanan[];
  ruangan: readonly RuanganLayanan[];
  peta: Peta;
  saringan: string;
  onUbah?: UbahMatriks;
}

export function MatriksRuangan({ kelompok, ruangan, peta, saringan, onUbah }: Props) {
  const wadah = useRef<HTMLDivElement>(null);
  const navigasi = useNavigasiSel();
  const menyaring = saringan !== "";
  const [dibuka, setDibuka] = useState<Record<string, boolean>>({});
  const baris = useMemo(() => kelompok.flatMap((k) => k.baris), [kelompok]);
  const bawaan = useMemo(() => terbukaAwal(kelompok), [kelompok]);
  const hitungan = useMemo(() => new Map(ruangan.map((r) => [r.id, hitungSel(peta, baris, [r])])), [ruangan, peta, baris]);
  const ukuran = { "--jumlah-kolom": ruangan.length } as CSSProperties;

  useEffect(() => {
    wadah.current?.scrollTo({ top: 0 });
  }, [saringan]);

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div
        ref={wadah}
        role="region"
        aria-label="Matriks layanan per ruangan, bisa digulir"
        tabIndex={0}
        style={ukuran}
        className="relative min-h-96 flex-1 scroll-pt-(--tinggi-lengket) scroll-pl-(--lebar-nama) overflow-auto overscroll-x-contain outline-none [--lebar-kolom:4.5rem] [--lebar-nama:11rem] [--tinggi-kepala:7rem] [--tinggi-lengket:9.25rem] [--tinggi-ruang:5.5rem] [--tinggi-unit:1.5rem] [container-type:scroll-state] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @3xl:[--lebar-nama:17rem] lg:min-h-0"
      >
        <table
          {...navigasi}
          role="grid"
          aria-label="Layanan per ruangan"
          aria-readonly={!onUbah || undefined}
          className="w-full min-w-[calc(var(--lebar-nama)+var(--jumlah-kolom)*var(--lebar-kolom))] table-fixed border-separate border-spacing-0"
        >
          <colgroup>
            <col className="w-(--lebar-nama)" />
            {ruangan.map((r) => (
              <col key={r.id} data-ruang={r.id} className="w-(--lebar-kolom) data-sorot:bg-slate-100/80" />
            ))}
            <col />
          </colgroup>
          <KepalaMatriks ruangan={ruangan} baris={baris} peta={peta} hitungan={hitungan} onUbah={onUbah} />
          {kelompok.map((k) => {
            const kunci = `${menyaring}-${k.kategori}`;
            return (
              <KelompokMatriks
                key={k.kategori}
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
      <KakiMatriks bisaUbah={onUbah !== undefined} />
    </div>
  );
}
