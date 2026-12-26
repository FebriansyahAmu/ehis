import { ChevronRight } from "lucide-react";
import type { BatchDitemukanDTO } from "@/lib/api/farmasi/lacakBatch";
import { tanggalKalender } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { kunciBatch } from "./petaLacak";

const ANGKA = new Intl.NumberFormat("id-ID");

export function DaftarBatch({ daftar, terpilih, onPilih }: {
  daftar: readonly BatchDitemukanDTO[];
  terpilih: string | null;
  onPilih: (batch: BatchDitemukanDTO) => void;
}) {
  return (
    <ul aria-label="Batch yang cocok" className="relative flex max-h-80 flex-col gap-1 overflow-y-auto">
      {daftar.map((b) => {
        const kunci = kunciBatch(b);
        return (
          <li key={kunci}>
            <button
              type="button"
              aria-pressed={kunci === terpilih}
              onClick={() => onPilih(b)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors outline-none hover:bg-slate-50",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:bg-emerald-50",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold break-words">
                  {b.nama} <span className="font-normal text-muted-foreground">{b.keterangan}</span>
                </span>
                <span className="block text-[11px] text-muted-foreground tabular-nums">
                  Batch <span className="font-medium text-foreground">{b.batchNo}</span>
                  {b.kedaluwarsa ? ` · kedaluwarsa ${tanggalKalender(b.kedaluwarsa)}` : " · tanpa tanggal kedaluwarsa"}
                </span>
              </span>
              <span className="shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
                sisa {ANGKA.format(b.sisa)} {b.satuan}
              </span>
              <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
