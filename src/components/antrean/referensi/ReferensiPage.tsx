"use client";

import type { ReactNode } from "react";
import { BookMarked, CalendarSync, Smartphone, Stethoscope } from "lucide-react";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { useSkeletonDelay } from "@/components/master/shared";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useMuat } from "@/hooks/useMuat";
import { useTabUrl } from "@/hooks/useParamUrl";
import { listJadwalAntrean } from "@/lib/api/antrean/jadwal";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { DeretTab, Halaman, KepalaHalaman, KerangkaHalaman } from "../shared/antreanUi";
import { JadwalHfisTab } from "./JadwalHfisTab";
import { MobileJknTab } from "./MobileJknTab";
import { PoliHfisTab } from "./PoliHfisTab";

const TAB = ["poli", "mjkn", "jadwal"] as const;

const OPSI = [
  { value: "poli", label: "Poli HFIS", ikon: Stethoscope },
  { value: "mjkn", label: "Kapasitas Mobile JKN", ikon: Smartphone },
  { value: "jadwal", label: "Jadwal HFIS", ikon: CalendarSync },
] as const;

export function ReferensiPage() {
  const loaded = useSkeletonDelay(500);
  const [tab, setTab] = useTabUrl(TAB);
  const jadwal = useMuat(listJadwalAntrean);

  function denganJadwal(isi: (jadwal: JadwalDokterDTO[]) => ReactNode) {
    if (jadwal.data) return isi(jadwal.data);
    if (!jadwal.galat) return <KerangkaDaftar baris={5} />;
    return (
      <GalatSederhana judul="Jadwal dokter belum termuat" pesan={jadwal.galat} onUlang={() => void jadwal.muat()} />
    );
  }

  if (!loaded) return <KerangkaHalaman />;

  return (
    <Halaman>
      <KepalaHalaman
        ikon={BookMarked}
        judul="Referensi"
        deskripsi="Kode poli, kapasitas, dan jadwal yang dipakai bersama BPJS"
      />
      <Tabs value={tab} onValueChange={setTab} activationMode="manual" className="gap-4">
        <DeretTab label="Jenis referensi" opsi={OPSI} />
        <TabsContent value="poli">
          <PoliHfisTab />
        </TabsContent>
        <TabsContent value="mjkn">{denganJadwal((isi) => <MobileJknTab jadwal={isi} />)}</TabsContent>
        <TabsContent value="jadwal">{denganJadwal((isi) => <JadwalHfisTab jadwal={isi} />)}</TabsContent>
      </Tabs>
    </Halaman>
  );
}
