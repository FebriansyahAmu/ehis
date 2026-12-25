"use client";

import { ArrowRight, Siren } from "lucide-react";
import { Langkah } from "@/components/shared/langkah/Langkah";
import { Button } from "@/components/ui/button";
import type { LabOrder } from "../../labShared";
import { useHasilSebelumnya } from "../tren/useTrenLab";
import { LencanaHasil } from "./LencanaHasil";
import { TabelHasil } from "./TabelHasil";
import { ringkasHasil } from "./prosesShared";

export function HasilTersimpan({ order, onBukaValidasi }: {
  order: LabOrder;
  onBukaValidasi: () => void;
}) {
  const { sebelumnya } = useHasilSebelumnya(order.id);
  const hasil = order.hasil ?? [];
  const dilaporkan = order.criticalNotifs?.filter((n) => n.confirmed) ?? [];
  const menungguValidasi = order.status === "Divalidasi";

  return (
    <Langkah
      no={2}
      judul="Entry hasil"
      status="selesai"
      terakhir
      ket={
        <>
          Disimpan <span className="font-medium text-slate-700">{order.analis || "analis"}</span>
          {menungguValidasi ? " · menunggu validasi" : " · sudah divalidasi"}
        </>
      }
      aksi={<LencanaHasil ringkas={ringkasHasil(hasil)} />}
    >
      <div className="flex flex-col gap-3 p-3.5">
        {dilaporkan.length > 0 && (
          <div className="rounded-lg bg-rose-50/70 px-3 py-2 ring-1 ring-rose-200 ring-inset">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-900">
              <Siren aria-hidden="true" className="size-3.5" />{dilaporkan.length} nilai kritis sudah dilaporkan
            </p>
            <ul className="mt-1 space-y-0.5 text-[11px] text-rose-800">
              {dilaporkan.map((n) => (
                <li key={`${n.testNama}-${n.nilai}`} className="tabular-nums">
                  {n.testNama} {n.nilai}, {n.metode?.toLowerCase()} ke {n.konfirmasiOleh}{n.waktu ? `, ${n.waktu}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}

        <TabelHasil hasil={hasil} editable={false} sebelumnya={sebelumnya} />

        {order.catatanAnalis && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
            <span className="font-medium text-slate-900">Catatan analis: </span>{order.catatanAnalis}
          </p>
        )}
        {menungguValidasi && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50/70 px-3 py-2 ring-1 ring-emerald-200 ring-inset">
            <p className="min-w-0 flex-1 basis-48 text-[11px] text-emerald-900">Hasil menunggu validasi dokter penanggung jawab Laboratorium.</p>
            <Button type="button" size="xs" variant="outline" onClick={onBukaValidasi}>Buka validasi<ArrowRight aria-hidden="true" /></Button>
          </div>
        )}
      </div>
    </Langkah>
  );
}
