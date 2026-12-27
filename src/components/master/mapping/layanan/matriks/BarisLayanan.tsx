import { memo } from "react";
import { berlakuDi } from "@/lib/master/layananUnit/berlaku";
import { balikkanSemua, hitungSel } from "@/lib/master/layananUnit/peta";
import type { BarisLayananDTO, PerubahanLayananInput } from "@/lib/schemas/master/layananUnit/matriks";
import { cn } from "@/lib/ui/utils";
import type { RuanganLayanan } from "../useMatriksLayanan";
import { KOLOM_LENGKET } from "./gaya";
import { KOLOM_BARIS, kolomRuang, SelMatriks } from "./SelMatriks";

export type UbahMatriks = (perubahan: PerubahanLayananInput | null) => void;

interface Props {
  baris: BarisLayananDTO;
  ruangan: readonly RuanganLayanan[];
  tertaut: ReadonlySet<string>;
  onUbah?: UbahMatriks;
}

const rincian = ({ kode, keterangan }: BarisLayananDTO): string => [kode, keterangan].filter(Boolean).join(" · ");

export const BarisLayanan = memo(function BarisLayanan({ baris, ruangan, tertaut, onUbah }: Props) {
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
              label={`${baris.nama} di semua ruangan yang tampil`}
              kolom={KOLOM_BARIS}
              onBalik={onUbah && (() => onUbah(balikkanSemua(peta, [baris], ruangan)))}
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 m-xs font-medium text-slate-800" title={baris.nama}>
              {baris.nama}
            </span>
            <span className="block truncate m-mini text-slate-500">{rincian(baris)}</span>
          </span>
          <span
            title={kosong ? "Belum dipetakan ke ruangan mana pun" : `Dikerjakan di ${tertaut.size} ruangan`}
            className={cn("shrink-0 rounded-md px-1.5 py-0.5 m-mini font-semibold tabular-nums", kosong ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700")}
          >
            {tertaut.size}
            <span className="sr-only"> ruangan</span>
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
      <td className="border-b border-slate-100 p-0" />
    </tr>
  );
});
