import { ArrowUpRight, DoorOpen, Send, type LucideIcon } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/ui/utils";
import type { CaraKeluar } from "./KepalaKeluar";
import type { BukaTab, TabTujuan } from "./tabTujuan";

const ISI: Record<Exclude<CaraKeluar, "Pindah">, { ikon: LucideIcon; judul: string; ket: string; tab: { tujuan: TabTujuan; label: string }[] }> = {
  Rujuk: {
    ikon: Send,
    judul: "Dirujuk ke rumah sakit lain",
    ket: "Isi surat rujukannya dulu. Sesudah pasien berangkat, selesaikan kunjungannya di Pasien Pulang supaya bed dilepas.",
    tab: [{ tujuan: "pulang", label: "Pasien Pulang" }, { tujuan: "rujukan", label: "Rujukan Keluar" }],
  },
  Pulang: {
    ikon: DoorOpen,
    judul: "Pulang atas permintaan sendiri atau meninggal",
    ket: "Keduanya dicatat di Pasien Pulang. Bed dilepas saat kunjungannya diselesaikan.",
    tab: [{ tujuan: "pulang", label: "Pasien Pulang" }],
  },
};

export function KeluarLain({ cara, onBukaTab }: { cara: Exclude<CaraKeluar, "Pindah">; onBukaTab: BukaTab }) {
  const { ikon: Ikon, judul, ket, tab } = ISI[cara];
  return (
    <Card className={cn(KARTU, "flex-row flex-wrap items-center gap-x-3 gap-y-3 p-4")}>
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Ikon className="size-4" /></span>
      <div className="min-w-0 flex-1 basis-64">
        <h3 className="text-[13px] font-semibold text-slate-900">{judul}</h3>
        <p className="mt-0.5 text-xs/relaxed text-slate-700">{ket}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {tab.map(({ tujuan, label }, i) => {
          const utama = i === tab.length - 1;
          return (
            <Button key={tujuan} type="button" variant={utama ? "default" : "outline"} size="xs" onClick={() => onBukaTab(tujuan)} className={cn(SENTUH, utama && TOMBOL_UTAMA)}>
              Buka {label}<ArrowUpRight aria-hidden="true" />
            </Button>
          );
        })}
      </div>
    </Card>
  );
}
