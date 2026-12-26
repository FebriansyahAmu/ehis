"use client";

import { Clock, Pill, ShieldCheck } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { AksiOrder } from "@/components/shared/medical-records/order/AksiOrder";
import { BarisRiwayat } from "@/components/shared/medical-records/order/BarisRiwayat";
import { BingkaiRiwayat } from "@/components/shared/medical-records/order/BingkaiRiwayat";
import { CatatanOrder, TabelOrder } from "@/components/shared/medical-records/order/TabelOrder";
import { Badge } from "@/components/ui/badge";
import { cancelResep, type ResepOrderDTO } from "@/lib/api/resep/resep";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { resepOrderBucket, resepOrderRowBg, resepOrderStatusCfg } from "./resepShared";
import type { ResepKunjungan } from "./useResepKunjungan";

export default function RiwayatOrderResep({ kunjunganId, resep, onCopy, canWrite = false }: {
  kunjunganId: string;
  resep: ResepKunjungan;
  onCopy?: (order: ResepOrderDTO) => void;
  canWrite?: boolean;
}) {
  async function batalkan(o: ResepOrderDTO) {
    try {
      resep.perbarui(await cancelResep(kunjunganId, o.id));
      toast.success("Order resep dibatalkan", `${o.depoNama}, ${o.items.length} obat`);
    } catch (e) {
      toast.error("Resep belum dibatalkan", pesanGalat(e));
    }
  }

  return (
    <BingkaiRiwayat nama="order resep" sumber="Depo Farmasi" riwayat={resep} kelompok={resepOrderBucket}>
      {(o) => (
        <BarisRiwayat
          judul={o.depoNama}
          cito={o.prioritas === "CITO"}
          status={resepOrderStatusCfg(o.status)}
          latar={resepOrderRowBg(o.status)}
          ringkas={
            <>
              <span className="inline-flex items-center gap-1"><Clock aria-hidden="true" /> {waktuSingkat(o.createdAt)}</span>
              <span className="inline-flex items-center gap-1"><Pill aria-hidden="true" /> {o.items.length} obat</span>
              {o.tteSignedAt && <span className="inline-flex items-center gap-1 text-emerald-800"><ShieldCheck aria-hidden="true" /> Ditandatangani</span>}
            </>
          }
          aksi={<AksiOrder onSalin={onCopy && (() => onCopy(o))} onBatal={canWrite && o.bisaDibatalkan ? () => batalkan(o) : undefined} />}
        >
          <TabelOrder
            kolom={["Obat", "Aturan pakai", "Jumlah"]}
            baris={o.items.map((it) => ({
              id: it.id,
              sel: [
                <span key="nama">
                  <span className={cn("font-medium", it.henti ? "text-slate-600 line-through" : "text-slate-800")}>{it.namaObat}</span>
                  {it.isHAM && <Badge className="ml-1 bg-rose-700 px-1.5 text-[10px] text-white">High Alert</Badge>}
                  {it.henti && <span className="block text-slate-600">Dihentikan {waktuSingkat(it.henti.pada)} oleh {it.henti.oleh}, {it.henti.alasan.toLowerCase()}</span>}
                </span>,
                [it.signa, it.rute].filter(Boolean).join(" · ") || "—",
                it.jumlah,
              ],
            }))}
          />
          <CatatanOrder judul="Catatan" isi={o.catatan} />
        </BarisRiwayat>
      )}
    </BingkaiRiwayat>
  );
}
