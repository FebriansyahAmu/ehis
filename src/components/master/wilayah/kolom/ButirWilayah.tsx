import { ChevronRight, Hospital } from "lucide-react";
import type { WilayahAnakDTO } from "@/lib/api/wilayah";
import { SATUAN_ANAK } from "@/lib/master/wilayah/jenis";
import { ruasKode } from "@/lib/master/wilayah/kode";
import { angka } from "@/lib/ui/angka";
import { cn } from "@/lib/ui/utils";

export type KeadaanButir = "biasa" | "dilalui" | "dibuka";

interface Props {
  wilayah: WilayahAnakDTO;
  keadaan: KeadaanButir;
  milikRs: boolean;
  ringkas: boolean;
  bisaTab: boolean;
  onPilih: (kode: string) => void;
}

const LATAR: Record<KeadaanButir, string> = {
  biasa: "text-slate-800 hover:bg-slate-100",
  dilalui: "bg-emerald-100/70 font-medium text-emerald-950 hover:bg-emerald-100",
  dibuka: "bg-emerald-700 font-medium text-white",
};

export function ButirWilayah({ wilayah, keadaan, milikRs, ringkas, bisaTab, onPilih }: Props) {
  const { kode, nama, jumlahAnak } = wilayah;
  const redup = keadaan === "dibuka" ? "text-emerald-100" : "text-slate-600";
  return (
    <button
      type="button"
      role="option"
      aria-selected={keadaan !== "biasa"}
      tabIndex={bisaTab ? 0 : -1}
      data-kode={kode}
      onClick={() => onPilih(kode)}
      className={cn(
        "flex w-full break-inside-avoid items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs/snug transition-colors duration-150 outline-none pointer-coarse:py-2.5",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid",
        keadaan === "dibuka" ? "focus-visible:outline-white" : "focus-visible:outline-emerald-700",
        LATAR[keadaan],
      )}
    >
      <span className={cn("shrink-0 tabular-nums", redup)}>{ruasKode(kode)}</span>
      <span className="min-w-0 flex-1 wrap-break-word">{nama}</span>
      {milikRs && (
        <span className={cn("shrink-0", keadaan === "dibuka" ? "text-amber-200" : "text-amber-700")}>
          <Hospital aria-hidden="true" className="size-3.5" />
          <span className="sr-only">Wilayah rumah sakit</span>
        </span>
      )}
      {jumlahAnak > 0 && (
        <>
          <span className={cn("shrink-0 text-[11px] tabular-nums", redup)}>
            {angka(jumlahAnak)} <span className={cn(ringkas && "sr-only")}>{SATUAN_ANAK[wilayah.level]}</span>
          </span>
          <ChevronRight aria-hidden="true" className={cn("size-3.5 shrink-0", keadaan === "dibuka" ? "text-emerald-100" : "text-slate-400")} />
        </>
      )}
    </button>
  );
}
