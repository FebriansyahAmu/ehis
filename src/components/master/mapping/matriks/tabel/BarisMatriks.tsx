import { memo } from "react";
import { berlakuDi } from "@/lib/master/matriks/jenis";
import { balikkanSemua, hitungSel } from "@/lib/master/matriks/peta";
import type { BarisMatriksDTO, PerubahanMatriks } from "@/lib/schemas/master/matriks/matriks";
import { cn } from "@/lib/ui/utils";
import { kapital, useSebutan } from "../sebutan";
import { DeretTanda } from "../TandaBaris";
import type { RuanganMatriks } from "../useMatriks";
import { KOLOM_LENGKET } from "./gaya";
import { KOLOM_BARIS, kolomRuang, SelMatriks } from "./SelMatriks";

export type UbahMatriks = (perubahan: PerubahanMatriks | null) => void;

interface Props {
  lapang: boolean;
  baris: BarisMatriksDTO;
  ruangan: readonly RuanganMatriks[];
  tertaut: ReadonlySet<string>;
  onUbah?: UbahMatriks;
}

export const rincian = ({ kode, keterangan }: BarisMatriksDTO): string => [kode, keterangan].filter(Boolean).join(" · ");

export const BarisMatriks = memo(function BarisMatriks({ lapang, baris, ruangan, tertaut, onUbah }: Props) {
  const sebutan = useSebutan();
  const peta = new Map([[baris.id, tertaut]]);
  const seluruh = hitungSel(peta, [baris], ruangan);
  const kosong = tertaut.size === 0;

  return (
    <tr className="group/baris hover:bg-slate-50">
      <th scope="row" className={cn(KOLOM_LENGKET, "z-10 bg-white p-0 text-left font-normal group-hover/baris:bg-slate-50")}>
        <div className="flex min-h-10 items-center gap-2 px-3 py-1.5">
          <span className="relative flex size-6 shrink-0 items-center justify-center">
            <SelMatriks
              hitungan={seluruh}
              label={`${baris.nama} di semua ${sebutan.ruangan} yang tampil`}
              kolom={KOLOM_BARIS}
              onBalik={onUbah && (() => onUbah(balikkanSemua(peta, [baris], ruangan)))}
            />
          </span>
          <span className="@container min-w-0 flex-1">
            <span className="flex flex-col gap-x-3 gap-y-1 @md:flex-row @md:items-center">
              <span className="min-w-0 @md:flex-1">
                <span className="line-clamp-2 m-xs font-medium text-slate-800" title={baris.nama}>
                  {baris.nama}
                </span>
                <span className="block truncate m-mini text-slate-500">{rincian(baris)}</span>
              </span>
              <DeretTanda tanda={baris.tanda} className="@md:justify-end" />
            </span>
          </span>
          <span
            title={kosong ? `Belum dipetakan ke ${sebutan.ruangan} mana pun` : `${kapital(sebutan.terisi)} di ${tertaut.size} ${sebutan.ruangan}`}
            className={cn("shrink-0 rounded-md px-1.5 py-0.5 m-mini font-semibold tabular-nums", kosong ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700")}
          >
            {tertaut.size}
            <span className="sr-only"> {sebutan.ruangan}</span>
          </span>
        </div>
      </th>
      {ruangan.map((r, i) => {
        const terisi = tertaut.has(r.id);
        const total = terisi || berlakuDi(baris.jenis, r.tipe) ? 1 : 0;
        return (
          <td key={r.id} data-ruang={r.id} className={cn("relative border-b border-slate-100 p-0 text-center transition-colors", terisi && "bg-emerald-50")}>
            <SelMatriks
              hitungan={{ isi: terisi ? 1 : 0, total }}
              label={`${baris.nama} di ${r.nama}`}
              kolom={kolomRuang(i)}
              onBalik={onUbah && (() => onUbah({ boleh: !terisi, baris: [{ id: baris.id, jenis: baris.jenis, ruanganIds: [r.id] }] }))}
            />
          </td>
        );
      })}
      {!lapang && <td className="border-b border-slate-100 p-0" />}
    </tr>
  );
});
