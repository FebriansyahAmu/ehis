"use client";

// Tab Layanan Farmasi: tiga langkah bernomor (Telaah → Siapkan & serahkan → Dokumen) + Riwayat resep.
// Langkah awal mengikuti status order. Telaah & penyiapan tetap terpasang saat berpindah tab agar
// isian tidak hilang; Riwayat dimuat saat dibuka. Sesudah telaah disetujui → pindah ke penyiapan;
// sesudah diserahkan → pindah ke dokumen (hanya bila penyimpanan berhasil).

import { Check, CornerUpLeft, History } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { FarmasiOrder, TelaahIsi } from "@/components/farmasi/farmasiShared";
import type { FarmasiOrderCallbacks } from "@/components/farmasi/FarmasiOrderTabs";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import type { FarmasiDispensingBody } from "@/lib/schemas/resep/resep";
import { DRAF_TELAAH, bisaDitelaah } from "./layananFarmasi/telaah/isianTelaah";
import TelaahPane from "./layananFarmasi/telaah/TelaahPane";
import DispensingPane from "./layananFarmasi/dispensing/DispensingPane";
import { DRAF_SERAH, bisaDiserahkan } from "./layananFarmasi/dispensing/isianSerah";
import DokumenPane from "./layananFarmasi/DokumenPane";
import { PeringatanDihentikan } from "./layananFarmasi/ObatDihentikan";
import RiwayatResepPane from "./layananFarmasi/RiwayatResepPane";

type Langkah = "telaah" | "dispensing" | "dokumen" | "riwayat";

const INGATAN_LANGKAH = makeIngatan<Langkah>({ maks: 8 });

function langkahAwal(o: FarmasiOrder): Langkah {
  if (o.status === "Selesai") return "dokumen";
  if (o.status === "Ditelaah" || o.status === "Siap Diserahkan") return "dispensing";
  return "telaah";
}

type Tanda = "selesai" | "kembali" | null;

function Nomor({ n, tanda }: { n: number; tanda: Tanda }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
        tanda === "selesai" ? "bg-emerald-600 text-white"
          : tanda === "kembali" ? "bg-rose-100 text-rose-700"
          : "text-slate-600 ring-1 ring-slate-300 ring-inset",
      )}
    >
      {tanda === "selesai" ? <Check className="size-2.5" strokeWidth={3} /> : tanda === "kembali" ? <CornerUpLeft className="size-2.5" /> : n}
    </span>
  );
}

const PEMICU = "flex-none px-2.5 text-xs data-[state=active]:text-emerald-800 after:bg-emerald-700 group-data-[orientation=horizontal]/tabs:after:bottom-0";

interface Props {
  order: FarmasiOrder;
  callbacks: FarmasiOrderCallbacks;
}

export default function LayananFarmasiTab({ order, callbacks }: Props) {
  const [aktif, setAktif] = useNilaiIngat<Langkah>(INGATAN_LANGKAH, `${order.id}:${order.status}`, langkahAwal(order));
  const tidakBisaDisimpan = [...(bisaDitelaah(order) ? [] : [DRAF_TELAAH]), ...(bisaDiserahkan(order) ? [] : [DRAF_SERAH])];

  const tandaTelaah: Tanda = order.telaah?.result === "Disetujui" ? "selesai" : order.telaah?.result === "Dikembalikan" ? "kembali" : null;
  const tandaSerah: Tanda = order.status === "Selesai" ? "selesai" : null;

  async function telaah(orderId: string, data: TelaahIsi) {
    const ok = await callbacks.onTelaahSubmit(orderId, data);
    if (ok && data.result === "Disetujui") setAktif("dispensing");
    return ok;
  }

  async function serahkan(orderId: string, isi: FarmasiDispensingBody) {
    const ok = await callbacks.onDispensasiSubmit(orderId, isi);
    if (ok) setAktif("dokumen");
    return ok;
  }

  const langkah: { value: Langkah; n: number; label: string; tanda: Tanda }[] = [
    { value: "telaah", n: 1, label: "Telaah resep", tanda: tandaTelaah },
    { value: "dispensing", n: 2, label: "Siapkan & serahkan", tanda: tandaSerah },
    { value: "dokumen", n: 3, label: "Dokumen", tanda: null },
  ];

  return (
    <Tabs value={aktif} onValueChange={(v) => setAktif(v as Langkah)} activationMode="manual" data-accent="emerald" className="gap-4">
      <TabsList variant="line" aria-label="Langkah layanan farmasi" className="h-9 w-full justify-start overflow-x-auto border-b border-slate-200 p-0">
        {langkah.map((l) => (
          <TabsTrigger key={l.value} value={l.value} className={PEMICU}>
            <Nomor n={l.n} tanda={l.tanda} />
            {l.label}
            {l.tanda && <span className="sr-only">{l.tanda === "selesai" ? " (selesai)" : " (dikembalikan)"}</span>}
          </TabsTrigger>
        ))}
        <TabsTrigger value="riwayat" className={cn(PEMICU, "ml-auto")}>
          <History aria-hidden="true" className="size-3.5" />
          Riwayat resep
        </TabsTrigger>
      </TabsList>

      <DrafTerkunci
        draf={tidakBisaDisimpan}
        subjek={order.id}
        alasan="Resep ini sudah diproses, jadi isian ini tidak bisa disimpan lagi."
      />
      <PeringatanDihentikan obat={order.obatDihentikan ?? []} />

      {/* forceMount + disembunyikan saat tidak aktif → isian telaah/penyiapan bertahan antartab. */}
      <TabsContent value="telaah" forceMount className="data-[state=inactive]:hidden">
        <TelaahPane order={order} onSubmit={telaah} />
      </TabsContent>
      <TabsContent value="dispensing" forceMount className="data-[state=inactive]:hidden">
        <DispensingPane order={order} onSubmit={serahkan} onKeTelaah={() => setAktif("telaah")} />
      </TabsContent>
      <TabsContent value="dokumen">
        <DokumenPane order={order} />
      </TabsContent>
      <TabsContent value="riwayat">
        <RiwayatResepPane order={order} />
      </TabsContent>
    </Tabs>
  );
}
