import { TriangleAlert } from "lucide-react";
import type { BedaBatch } from "@/lib/inventory/bagiBatch";
import { tanggalKalender } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

export function PeringatanBatch({ beda, akibat, className }: { beda: BedaBatch | null; akibat?: string; className?: string }) {
  return (
    <div role="status" className={beda ? cn("flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-[11px]/relaxed text-amber-900", className) : "sr-only"}>
      {beda && (
        <>
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <p className="min-w-0 break-words tabular-nums">
            {beda.kedaluwarsa
              ? `Di stok, batch ${beda.batchNo} tercatat kedaluwarsa ${tanggalKalender(beda.kedaluwarsa)}. Cocokkan lagi tanggalnya dengan kemasan.`
              : `Batch ${beda.batchNo} tidak ada di stok. Cocokkan lagi nomornya dengan kemasan.`}
            {akibat && ` ${akibat}`}
          </p>
        </>
      )}
    </div>
  );
}
