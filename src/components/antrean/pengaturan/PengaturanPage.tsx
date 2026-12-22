"use client";

// ANT3 — Pengaturan antrean: pos & loket, pemetaan poli per pos, hak akses, dan jadwal dokter
// (baca saja dari Master). Tab tersimpan di URL (?tab=).

import { CalendarClock, MapPin, ShieldCheck, SlidersHorizontal, Stethoscope } from "lucide-react";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useSkeletonDelay } from "@/components/master/shared";
import { POLI_ONSITE } from "@/lib/antrean/onsiteMock";
import { usePosStore } from "@/lib/antrean/posStore";
import { DeretTab, Halaman, KepalaHalaman, KerangkaHalaman, useTabUrl } from "../shared/antreanUi";
import { HakAksesTab } from "./HakAksesTab";
import { JadwalDokterTab } from "./JadwalDokterTab";
import { PemetaanPoliTab } from "./PemetaanPoliTab";
import { PosLoketTab } from "./PosLoketTab";

const TAB = ["pos", "poli", "akses", "jadwal"] as const;

export function PengaturanPage() {
  const loaded = useSkeletonDelay(500);
  const [tab, setTab] = useTabUrl(TAB);
  const pos = usePosStore();
  const tanpaPos = POLI_ONSITE.filter((p) => !pos.some((x) => x.poli.includes(p.kode))).length;

  if (!loaded) return <KerangkaHalaman />;

  return (
    <Halaman>
      <KepalaHalaman ikon={SlidersHorizontal} judul="Pengaturan" deskripsi="Pos antrean, loket, dan poli yang dilayani" />
      <Tabs value={tab} onValueChange={setTab} activationMode="manual" className="gap-4">
        <DeretTab
          label="Bagian pengaturan"
          opsi={[
            { value: "pos", label: "Pos dan loket", ikon: MapPin, lencana: { teks: pos.length, tone: "slate", ket: "pos" } },
            {
              value: "poli",
              label: "Pemetaan poli",
              ikon: Stethoscope,
              lencana: tanpaPos > 0 ? { teks: tanpaPos, tone: "amber", ket: "poli belum dilayani pos mana pun" } : undefined,
            },
            { value: "akses", label: "Hak akses", ikon: ShieldCheck },
            { value: "jadwal", label: "Jadwal dokter", ikon: CalendarClock },
          ]}
        />
        <TabsContent value="pos">
          <PosLoketTab onAturPoli={() => setTab("poli")} />
        </TabsContent>
        <TabsContent value="poli">
          <PemetaanPoliTab onTambahPos={() => setTab("pos")} />
        </TabsContent>
        <TabsContent value="akses">
          <HakAksesTab />
        </TabsContent>
        <TabsContent value="jadwal">
          <JadwalDokterTab />
        </TabsContent>
      </Tabs>
    </Halaman>
  );
}
