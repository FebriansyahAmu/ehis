"use client";

// ANT6 — Referensi antrean: padanan kode poli HFIS, kapasitas yang tampil di Mobile JKN, dan tarik
// jadwal dokter dari HFIS. Tab tersimpan di URL (?tab=).

import { BookMarked, CalendarSync, Smartphone, Stethoscope } from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useSkeletonDelay } from "@/components/master/shared";
import { DeretTab, Halaman, KepalaHalaman, KerangkaHalaman, useTabUrl } from "../shared/antreanUi";
import { JadwalHfisTab } from "./JadwalHfisTab";
import { MobileJknTab } from "./MobileJknTab";
import { PoliHfisTab } from "./PoliHfisTab";

const TAB = ["poli", "mjkn", "jadwal"] as const;

export function ReferensiPage() {
  const loaded = useSkeletonDelay(500);
  const [tab, setTab] = useTabUrl(TAB);

  if (!loaded) return <KerangkaHalaman />;

  return (
    <Halaman>
      <KepalaHalaman ikon={BookMarked} judul="Referensi" deskripsi="Kode poli, kapasitas, dan jadwal yang dipakai bersama BPJS" />
      <Tabs value={tab} onValueChange={setTab} activationMode="manual" className="gap-4">
        <DeretTab
          label="Jenis referensi"
          opsi={[
            { value: "poli", label: "Poli HFIS", ikon: Stethoscope },
            { value: "mjkn", label: "Kapasitas Mobile JKN", ikon: Smartphone },
            { value: "jadwal", label: "Jadwal HFIS", ikon: CalendarSync },
          ]}
        />
        <TabsContent value="poli">
          <PoliHfisTab />
        </TabsContent>
        <TabsContent value="mjkn">
          <MobileJknTab />
        </TabsContent>
        <TabsContent value="jadwal">
          <JadwalHfisTab />
        </TabsContent>
      </Tabs>
    </Halaman>
  );
}
