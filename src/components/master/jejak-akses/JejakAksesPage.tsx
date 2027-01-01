"use client";

import { History, Lock, MapPinOff, ShieldAlert } from "lucide-react";
import { DeretTab, type OpsiTab } from "@/components/antrean/shared/antreanUi";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useTabUrl } from "@/hooks/useParamUrl";
import { AksesDarurat } from "./AksesDarurat";
import { LuarArea } from "./LuarArea";
import { RiwayatAkses } from "./RiwayatAkses";

const TAB = ["riwayat", "luar-area", "darurat"] as const;

const OPSI_TAB: readonly OpsiTab<(typeof TAB)[number]>[] = [
  { value: "riwayat", label: "Riwayat akses", ikon: History },
  { value: "luar-area", label: "Di luar area", ikon: MapPinOff },
  { value: "darurat", label: "Akses darurat", ikon: ShieldAlert },
];

export default function JejakAksesPage() {
  const [tab, setTab] = useTabUrl(TAB);

  return (
    <div data-accent="teal" className="min-h-full space-y-4 bg-slate-50 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900">
            <History className="size-5 text-teal-700" aria-hidden="true" />
            Jejak Akses Rekam Medis
          </h1>
          <p className="m-sm mt-1 max-w-3xl text-slate-600">
            Siapa membuka rekam medis pasien, kapan, dan bagian apa. Dicatat otomatis setiap kali data pasien
            dibuka; akses berulang dalam 15 menit digabung menjadi satu baris.
          </p>
        </div>
        <Badge variant="outline" className="gap-1 border-transparent bg-slate-200/70 text-slate-700">
          <Lock className="size-3" aria-hidden="true" />
          Tidak bisa diubah atau dihapus
        </Badge>
      </header>

      <Tabs value={tab} onValueChange={setTab} activationMode="manual" className="gap-4">
        <DeretTab label="Jejak akses" opsi={OPSI_TAB} />
        <TabsContent value="riwayat" forceMount className="data-[state=inactive]:hidden">
          <RiwayatAkses />
        </TabsContent>
        <TabsContent value="luar-area">
          <LuarArea />
        </TabsContent>
        <TabsContent value="darurat">
          <AksesDarurat />
        </TabsContent>
      </Tabs>
    </div>
  );
}
