"use client";

import { useState } from "react";
import { AlertCircle, Clock, FileText, Radiation, Wallet } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { cancelRadOrder, listRadOrders, type RadOrderDTO } from "@/lib/api/rad/radOrder";
import { labelModalitas } from "@/lib/radiologi/modalitas";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { AksiOrder } from "../order/AksiOrder";
import { BarisRiwayat } from "../order/BarisRiwayat";
import { BingkaiRiwayat } from "../order/BingkaiRiwayat";
import { CatatanOrder, TabelOrder } from "../order/TabelOrder";
import { useRiwayatOrder } from "../order/useRiwayatOrder";
import { HasilRad } from "./HasilRad";
import { fmtRp } from "./orderRadShared";
import { kelompokOrderRad, latarOrderRad, statusOrderRad } from "./statusOrderRad";

const totalHarga = (o: RadOrderDTO) => o.items.reduce((jumlah, it) => jumlah + (it.harga ?? 0), 0);

export default function RiwayatOrderRad({ kunjunganId, onCopy, canWrite = false, refreshSignal = 0 }: {
  kunjunganId: string;
  onCopy?: (order: RadOrderDTO) => void;
  canWrite?: boolean;
  refreshSignal?: number;
}) {
  const riwayat = useRiwayatOrder(kunjunganId, refreshSignal, listRadOrders);
  const [hasil, setHasil] = useState<RadOrderDTO | null>(null);

  async function batalkan(o: RadOrderDTO) {
    try {
      riwayat.perbarui(await cancelRadOrder(kunjunganId, o.id));
      toast.success("Order radiologi dibatalkan", `${o.items.length} pemeriksaan`);
    } catch (e) {
      toast.error("Order belum dibatalkan", pesanGalat(e));
    }
  }

  return (
    <>
      <BingkaiRiwayat nama="order radiologi" sumber="Radiologi" riwayat={riwayat} kelompok={kelompokOrderRad}>
        {(o) => (
          <BarisRiwayat
            judul={o.radNama}
            cito={o.prioritas === "CITO"}
            status={statusOrderRad(o.status)}
            latar={latarOrderRad(o.status)}
            ringkas={
              <>
                <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" /> {waktuSingkat(o.createdAt)}</span>
                <span className="inline-flex items-center gap-1"><Radiation aria-hidden="true" /> {o.items.length} pemeriksaan</span>
                {totalHarga(o) > 0 && <span className="inline-flex items-center gap-1 text-emerald-800 tabular-nums"><Wallet aria-hidden="true" /> {fmtRp(totalHarga(o))}</span>}
              </>
            }
            aksi={
              <>
                {o.status === "Menunggu" && <AksiOrder onSalin={onCopy && (() => onCopy(o))} onBatal={canWrite ? () => batalkan(o) : undefined} />}
                {o.status === "Selesai" && (
                  <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setHasil(o)}>
                    <FileText aria-hidden="true" />
                    Lihat hasil
                  </Button>
                )}
              </>
            }
          >
            <TabelOrder
              kolom={["Pemeriksaan", "Modalitas", "Waktu layanan", "Tarif"]}
              baris={o.items.map((it) => ({
                id: it.id,
                sel: [
                  <span key="nama" className="font-medium text-slate-800">
                    {it.nama} <span className="text-[10px] font-normal text-slate-500">{it.kode}</span>
                    {it.acsn && <span className="mt-0.5 block text-[10px] font-normal text-sky-800 tabular-nums">ACSN {it.acsn}</span>}
                  </span>,
                  labelModalitas(it.modalitas),
                  it.waktuTunggu || "—",
                  it.harga === null ? "Belum bertarif" : fmtRp(it.harga),
                ],
              }))}
            />
            <CatatanOrder judul="Klinis" isi={o.catatan} />
            {o.status === "Ditolak" && (
              <p className="mt-2 flex items-center gap-1 text-[11px] text-rose-700"><AlertCircle aria-hidden="true" size={11} /> Order ditolak Radiologi, perlu dikirim ulang.</p>
            )}
          </BarisRiwayat>
        )}
      </BingkaiRiwayat>
      {hasil && <HasilRad kunjunganId={kunjunganId} order={hasil} onTutup={() => setHasil(null)} />}
    </>
  );
}
