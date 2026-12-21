"use client";

// Hasil tervalidasi TERAKHIR pasien yang sama (order lain berstatus Selesai, dibuat sebelum order ini)
// → nilai per parameter untuk kolom "Sebelumnya" dan delta check (ISO 15189: pemeriksaan konsistensi
// terhadap hasil terdahulu). 2 panggilan: riwayat order pasien (GET /lab/orders?noRM=) lalu hasil order
// terpilih. Gagal = diam (kolom kosong) — bukan penghalang entry hasil.

import { useEffect, useState } from "react";
import { listLabWorklist } from "@/lib/api/lab/labOrder";
import { getLabResult } from "@/lib/api/lab/labResult";
import type { LabOrder } from "../../labShared";
import { kunciParameter, type NilaiSebelumnya } from "./prosesShared";

export function useHasilSebelumnya(order: LabOrder): ReadonlyMap<string, NilaiSebelumnya> {
  const [peta, setPeta] = useState<ReadonlyMap<string, NilaiSebelumnya>>(() => new Map());
  const masuk = order.timestamps.order;

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        const riwayat = await listLabWorklist({ noRM: order.noRM }, ac.signal);
        const batas = masuk ? Date.parse(masuk) : Number.POSITIVE_INFINITY;
        const lalu = riwayat
          .filter((o) => o.id !== order.id && o.status === "Selesai" && Date.parse(o.createdAt) < batas)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
        if (!lalu || ac.signal.aborted) return;
        const res = await getLabResult(lalu.id, ac.signal);
        if (!res || ac.signal.aborted) return;
        const m = new Map<string, NilaiSebelumnya>();
        for (const v of res.values) {
          if (!v.nilai) continue;
          m.set(kunciParameter({ labParameterId: v.labParameterId, rowKey: v.rowKey, kode: v.kodeTes }), {
            nilai: v.nilai,
            waktu: res.validatedAt ?? res.createdAt,
            noOrder: lalu.noOrder,
          });
        }
        setPeta(m);
      } catch { /* diam — kolom "Sebelumnya" kosong */ }
    })();
    return () => ac.abort();
  }, [order.id, order.noRM, masuk]);

  return peta;
}
