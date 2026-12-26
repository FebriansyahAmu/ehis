"use client";

import { useState } from "react";
import { AlertCircle, Clock, FlaskConical, Wallet } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cancelLabOrder, listLabOrders, type LabOrderDTO } from "@/lib/api/lab/labOrder";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { AksiOrder } from "../order/AksiOrder";
import { BarisRiwayat } from "../order/BarisRiwayat";
import { BingkaiRiwayat } from "../order/BingkaiRiwayat";
import { CatatanOrder, TabelOrder } from "../order/TabelOrder";
import { useRiwayatOrder } from "../order/useRiwayatOrder";
import { HasilLab } from "./HasilLab";
import { fmtRp, KategoriChip, labOrderBucket, labOrderRowBg, labOrderStatusCfg, toKategoriLab } from "./orderLabShared";

const orderDikirim = async (kunjunganId: string, signal: AbortSignal) =>
  (await listLabOrders(kunjunganId, signal)).filter((o) => o.jenis !== "POCT");

const totalHarga = (o: LabOrderDTO) => o.items.reduce((jumlah, it) => jumlah + (it.harga ?? 0), 0);

export default function RiwayatOrderLab({ kunjunganId, onCopy, canWrite = false, refreshSignal = 0 }: {
  kunjunganId: string;
  onCopy?: (order: LabOrderDTO) => void;
  canWrite?: boolean;
  refreshSignal?: number;
}) {
  const riwayat = useRiwayatOrder(kunjunganId, refreshSignal, orderDikirim);
  const [hasil, setHasil] = useState<LabOrderDTO | null>(null);

  async function batalkan(o: LabOrderDTO) {
    try {
      riwayat.perbarui(await cancelLabOrder(kunjunganId, o.id));
      toast.success("Order lab dibatalkan", `${o.labNama}, ${o.items.length} pemeriksaan`);
    } catch (e) {
      toast.error("Order belum dibatalkan", pesanGalat(e));
    }
  }

  return (
    <>
      <BingkaiRiwayat nama="order lab" sumber="Laboratorium" riwayat={riwayat} kelompok={labOrderBucket}>
        {(o) => (
          <BarisRiwayat
            judul={o.labNama}
            cito={o.prioritas === "CITO"}
            status={labOrderStatusCfg(o.status)}
            latar={labOrderRowBg(o.status)}
            lencana={o.jenis === "Tambahan" && <Badge className="bg-sky-50 text-[10px] text-sky-800">Tambahan, diminta {o.peminta}</Badge>}
            ringkas={
              <>
                <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" /> {waktuSingkat(o.createdAt)}</span>
                <span className="inline-flex items-center gap-1"><FlaskConical aria-hidden="true" /> {o.items.length} pemeriksaan</span>
                {totalHarga(o) > 0 && <span className="inline-flex items-center gap-1 text-emerald-800 tabular-nums"><Wallet aria-hidden="true" /> {fmtRp(totalHarga(o))}</span>}
              </>
            }
            aksi={
              <>
                {o.status === "Menunggu" && <AksiOrder onSalin={onCopy && (() => onCopy(o))} onBatal={canWrite ? () => batalkan(o) : undefined} />}
                {o.status === "Selesai" && (
                  <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setHasil(o)}>
                    <FlaskConical aria-hidden="true" />
                    Lihat hasil
                  </Button>
                )}
              </>
            }
          >
            <TabelOrder
              kolom={["Pemeriksaan", "Kategori", "Waktu layanan", "Tarif"]}
              baris={o.items.map((it) => ({
                id: it.id,
                sel: [
                  <span key="nama" className="font-medium text-slate-800">{it.namaTes} <span className="text-[10px] font-normal text-slate-500">{it.kodeTes}</span></span>,
                  <KategoriChip key="kategori" kategori={toKategoriLab(it.kategori)} />,
                  it.waktuTunggu || "—",
                  it.harga === null ? "Belum bertarif" : fmtRp(it.harga),
                ],
              }))}
            />
            <CatatanOrder judul="Catatan" isi={o.catatan} />
            {o.status === "Ditolak" && (
              <p className="mt-2 flex items-center gap-1 text-[11px] text-rose-700"><AlertCircle aria-hidden="true" size={11} /> Sampel ditolak Laboratorium, perlu diambil ulang.</p>
            )}
          </BarisRiwayat>
        )}
      </BingkaiRiwayat>
      {hasil && <HasilLab kunjunganId={kunjunganId} order={hasil} onTutup={() => setHasil(null)} />}
    </>
  );
}
