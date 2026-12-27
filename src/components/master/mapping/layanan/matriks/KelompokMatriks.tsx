import { ChevronRight, FlaskConical, ScanLine, Stethoscope, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { JenisBaris } from "@/lib/master/layananUnit/berlaku";
import { balikkanSemua, hitungSel, ruanganTertaut, type Peta } from "@/lib/master/layananUnit/peta";
import type { KelompokLayanan } from "@/lib/master/layananUnit/tampilan";
import { cn } from "@/lib/ui/utils";
import type { RuanganLayanan } from "../useMatriksLayanan";
import { BarisLayanan, type UbahMatriks } from "./BarisLayanan";
import { KOLOM_LENGKET } from "./gaya";
import { KOLOM_JUDUL, kolomRuang, SelMatriks } from "./SelMatriks";

export const IKON_JENIS: Record<JenisBaris, LucideIcon> = { tindakan: Stethoscope, lab: FlaskConical, rad: ScanLine };
export const BARIS_SEKALI = 40;

interface Props {
  kelompok: KelompokLayanan;
  ruangan: readonly RuanganLayanan[];
  peta: Peta;
  terbuka: boolean;
  onBuka: (terbuka: boolean) => void;
  onUbah?: UbahMatriks;
}

export function KelompokMatriks({ kelompok, ruangan, peta, terbuka, onBuka, onUbah }: Props) {
  const [batas, setBatas] = useState(BARIS_SEKALI);
  const { label, jenis, baris } = kelompok;
  const Ikon = IKON_JENIS[jenis];
  const sisa = baris.length - batas;

  return (
    <tbody>
      <tr className="h-9">
        <th scope="rowgroup" className={cn(KOLOM_LENGKET, "top-(--tinggi-kepala) z-[16] bg-slate-100 p-0 text-left font-normal")}>
          <button
            type="button"
            aria-expanded={terbuka}
            onClick={() => onBuka(!terbuka)}
            tabIndex={-1}
            data-kolom={KOLOM_JUDUL}
            className="flex h-9 w-full items-center gap-1.5 px-2.5 text-left outline-none hover:bg-slate-200/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0 text-slate-500 transition-transform motion-reduce:transition-none", terbuka && "rotate-90")} />
            <Ikon aria-hidden="true" className="size-3.5 shrink-0 text-slate-600" />
            <span className="min-w-0 flex-1 truncate m-xs font-semibold text-slate-900">{label}</span>
            <span className="shrink-0 m-mini text-slate-600 tabular-nums">
              {baris.length}
              <span className="sr-only"> layanan</span>
            </span>
          </button>
        </th>
        {ruangan.map((r, i) => (
          <td key={r.id} data-ruang={r.id} className="sticky top-(--tinggi-kepala) z-[15] border-b border-slate-200 bg-slate-100 p-0 text-center">
            <SelMatriks
              hitungan={hitungSel(peta, baris, [r])}
              label={`Semua ${label} yang tampil di ${r.nama}`}
              kolom={kolomRuang(i)}
              onBalik={onUbah && (() => onUbah(balikkanSemua(peta, baris, [r])))}
            />
          </td>
        ))}
        <td className="sticky top-(--tinggi-kepala) z-[15] border-b border-slate-200 bg-slate-100 p-0" />
      </tr>
      {terbuka &&
        baris.slice(0, batas).map((b) => <BarisLayanan key={b.id} baris={b} ruangan={ruangan} tertaut={ruanganTertaut(peta, b.id)} onUbah={onUbah} />)}
      {terbuka && sisa > 0 && (
        <tr>
          <th scope="row" className={cn(KOLOM_LENGKET, "z-10 bg-white px-3 py-1.5 text-left font-normal")}>
            <Button type="button" variant="secondary" size="xs" tabIndex={-1} data-kolom={KOLOM_JUDUL} onClick={() => setBatas((lama) => lama + BARIS_SEKALI)}>
              Tampilkan {Math.min(sisa, BARIS_SEKALI)} lagi
            </Button>
          </th>
          <td colSpan={ruangan.length + 1} className="border-b border-slate-100 px-3 text-left m-mini text-muted-foreground">
            {sisa} layanan belum ditampilkan
          </td>
        </tr>
      )}
    </tbody>
  );
}
