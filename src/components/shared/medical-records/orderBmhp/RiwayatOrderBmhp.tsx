"use client";

import { Clock, Package } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { cancelBmhpOrder, listBmhpOrders, type BmhpOrderDTO } from "@/lib/api/bmhpOrder/bmhpOrder";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { AksiOrder } from "../order/AksiOrder";
import { BarisRiwayat } from "../order/BarisRiwayat";
import { BingkaiRiwayat } from "../order/BingkaiRiwayat";
import { CatatanOrder, TabelOrder } from "../order/TabelOrder";
import { useRiwayatOrder } from "../order/useRiwayatOrder";
import { bmhpOrderBucket, bmhpOrderRowBg, bmhpOrderStatusCfg, formatRp } from "./bmhpOrderShared";

const totalHarga = (o: BmhpOrderDTO) => o.items.reduce((jumlah, it) => jumlah + (it.harga ?? 0) * it.jumlah, 0);

export default function RiwayatOrderBmhp({ kunjunganId, onCopy, canWrite = false, refreshKey = 0 }: {
  kunjunganId: string;
  onCopy?: (order: BmhpOrderDTO) => void;
  canWrite?: boolean;
  refreshKey?: number;
}) {
  const riwayat = useRiwayatOrder(kunjunganId, refreshKey, listBmhpOrders);

  async function batalkan(o: BmhpOrderDTO) {
    try {
      riwayat.perbarui(await cancelBmhpOrder(kunjunganId, o.id));
      toast.success("Order BMHP dibatalkan", `${o.depoNama}, ${o.items.length} barang`);
    } catch (e) {
      toast.error("Order belum dibatalkan", pesanGalat(e));
    }
  }

  return (
    <BingkaiRiwayat nama="order BMHP" sumber="Depo Farmasi" ikon={Package} riwayat={riwayat} kelompok={bmhpOrderBucket}>
      {(o) => (
        <BarisRiwayat
          judul={o.depoNama}
          cito={o.prioritas === "CITO"}
          status={bmhpOrderStatusCfg(o.status)}
          latar={bmhpOrderRowBg(o.status)}
          ringkas={
            <>
              <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" /> {waktuSingkat(o.createdAt)}</span>
              <span className="inline-flex items-center gap-1"><Package aria-hidden="true" /> {o.items.length} barang</span>
              {totalHarga(o) > 0 && <span className="tabular-nums">{formatRp(totalHarga(o))}</span>}
            </>
          }
          aksi={o.status === "Menunggu" && <AksiOrder onSalin={onCopy && (() => onCopy(o))} onBatal={canWrite ? () => batalkan(o) : undefined} />}
        >
          <TabelOrder
            kolom={["BMHP", "Jumlah", "Subtotal"]}
            baris={o.items.map((it) => ({
              id: it.id,
              sel: [
                <span key="nama">
                  <span className="font-medium text-slate-800">{it.nama}</span>
                  {it.keterangan && ` (${it.keterangan})`}
                  <span className="block text-[10px] text-slate-500">{[it.kode, it.kategori].filter(Boolean).join(", ")}</span>
                </span>,
                <span key="jumlah" className="tabular-nums">{it.jumlah} {it.satuan}</span>,
                it.harga ? formatRp(it.harga * it.jumlah) : "—",
              ],
            }))}
          />
          <CatatanOrder judul="Catatan" isi={o.catatan} />
        </BarisRiwayat>
      )}
    </BingkaiRiwayat>
  );
}
