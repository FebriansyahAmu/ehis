import { balikkanSemua, type HitunganSel, type Peta } from "@/lib/master/matriks/peta";
import type { BarisMatriksDTO } from "@/lib/schemas/master/matriks/matriks";
import { cn } from "@/lib/ui/utils";
import { UNIT_CATEGORY_CFG } from "../../kolom/kategoriRuangan";
import { kelompokkanKolom } from "../../kolom/kolomRuangan";
import { kapital, useSebutan } from "../sebutan";
import type { RuanganMatriks } from "../useMatriks";
import type { UbahMatriks } from "./BarisMatriks";
import { KOLOM_LENGKET } from "./gaya";
import { kolomRuang, SelMatriks } from "./SelMatriks";

interface Props {
  lapang: boolean;
  ruangan: readonly RuanganMatriks[];
  baris: readonly BarisMatriksDTO[];
  peta: Peta;
  hitungan: ReadonlyMap<string, HitunganSel>;
  onUbah?: UbahMatriks;
}

export function KepalaMatriks({ lapang, ruangan, baris, peta, hitungan, onUbah }: Props) {
  const sebutan = useSebutan();
  return (
    <thead>
      <tr className="h-(--tinggi-unit)">
        <th scope="col" rowSpan={2} className={cn(KOLOM_LENGKET, "top-0 z-30 bg-white px-3 pb-2 text-left align-bottom")}>
          <span className="block m-xs font-semibold text-slate-900">{kapital(sebutan.baris)}</span>
          <span className="block m-mini font-normal text-muted-foreground tabular-nums">{baris.length} baris</span>
        </th>
        {kelompokkanKolom(ruangan).map(({ unitId, nama, jalur, isi }) => {
          const { bg, text } = UNIT_CATEGORY_CFG[isi[0].category];
          return (
            <th
              key={unitId}
              scope="colgroup"
              colSpan={isi.length}
              title={jalur}
              className={cn("sticky top-0 z-20 border-r border-slate-200 px-1.5 py-0 text-left m-mini font-semibold", bg, text)}
            >
              <span className="sticky left-[calc(var(--lebar-nama)+0.375rem)] inline-block max-w-full truncate align-middle">{nama}</span>
            </th>
          );
        })}
        {!lapang && <th aria-hidden="true" className="sticky top-0 z-20 bg-slate-50 p-0" />}
      </tr>
      <tr className="h-(--tinggi-ruang)">
        {ruangan.map((r, i) => {
          const sel = hitungan.get(r.id) ?? { isi: 0, total: 0 };
          const akhirUnit = ruangan[i + 1]?.unitId !== r.unitId;
          return (
            <th
              key={r.id}
              scope="col"
              data-ruang={r.id}
              className={cn("group/ruang sticky top-(--tinggi-unit) z-20 border-b border-slate-200 bg-white p-0 align-bottom font-normal hover:bg-slate-50", akhirUnit && "border-r")}
            >
              <span className={cn("flex flex-col items-center px-1", lapang ? "pb-0.5" : "gap-1 pb-1.5")}>
                <span title={`${r.nama} · ${r.kode}`} className={cn("m-mini font-medium break-words text-slate-800", lapang ? "line-clamp-2" : "line-clamp-3")}>
                  {r.nama}
                </span>
                <span className="flex items-center m-mini text-slate-600 tabular-nums">
                  <span className="relative flex size-6 items-center justify-center">
                    <SelMatriks
                      hitungan={sel}
                      label={`Semua ${sebutan.baris} yang tampil di ${r.nama}`}
                      kolom={kolomRuang(i)}
                      onBalik={onUbah && (() => onUbah(balikkanSemua(peta, baris, [r])))}
                    />
                  </span>
                  {sel.isi}
                </span>
              </span>
            </th>
          );
        })}
        {!lapang && <th aria-hidden="true" className="sticky top-(--tinggi-unit) z-20 border-b border-slate-200 bg-white p-0" />}
      </tr>
    </thead>
  );
}
