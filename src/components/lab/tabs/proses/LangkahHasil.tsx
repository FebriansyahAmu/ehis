"use client";

import { Langkah } from "@/components/shared/langkah/Langkah";
import type { LabOrder } from "../../labShared";
import { FormHasil } from "./FormHasil";
import { HasilTersimpan } from "./HasilTersimpan";
import { bisaDiisi } from "./isianHasil";

export function LangkahHasil({ order, analis, bolehSimpan, onDisimpan, onBukaValidasi }: {
  order: LabOrder;
  analis: string;
  bolehSimpan: boolean;
  onDisimpan: () => Promise<void>;
  onBukaValidasi: () => void;
}) {
  if (bisaDiisi(order)) {
    return <FormHasil order={order} analis={analis} bolehSimpan={bolehSimpan} onDisimpan={onDisimpan} />;
  }
  if (order.status === "Divalidasi" || order.status === "Selesai") {
    return <HasilTersimpan order={order} onBukaValidasi={onBukaValidasi} />;
  }
  return (
    <Langkah
      no={2}
      judul="Entry hasil"
      status="terkunci"
      terakhir
      ket={order.status === "Ditolak" ? "Sampel ditolak, tidak ada hasil untuk diisi" : "Terima order lebih dulu untuk mulai mengisi hasil"}
    />
  );
}
