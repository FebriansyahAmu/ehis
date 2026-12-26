import { useCallback } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { PeringatanBatch } from "@/components/shared/batch/PeringatanBatch";
import { useMuat } from "@/hooks/useMuat";
import { getInvItemDetail, type InvStockRowDTO } from "@/lib/api/inventory/stock";
import { bedaTanggal } from "@/lib/inventory/bagiBatch";

export function CocokkanBatch({ item: { itemJenis, itemId }, batchNo, kedaluwarsa }: {
  item: Pick<InvStockRowDTO, "itemJenis" | "itemId">;
  batchNo: string;
  kedaluwarsa: string;
}) {
  const ambil = useCallback(
    async (signal: AbortSignal) => (await getInvItemDetail(itemJenis, itemId, signal)).batches.map((b) => ({ batchNo: b.batchNo, kedaluwarsa: b.expiryDate })),
    [itemJenis, itemId],
  );
  const { data, galat, muat } = useMuat(ambil);
  if (galat && !data) return <GalatSederhana judul="Batch belum bisa dicocokkan dengan stok" pesan={galat} onUlang={() => void muat()} />;
  return (
    <PeringatanBatch
      beda={bedaTanggal(data ?? [], { batchNo, kedaluwarsa })}
      akibat="Tanggal di stok tidak berubah selama batch lamanya belum habis."
    />
  );
}
