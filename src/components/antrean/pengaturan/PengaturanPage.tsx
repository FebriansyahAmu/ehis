"use client";

import Link from "next/link";
import { CalendarClock, MapPin, Printer, RotateCcw, ShieldCheck, SlidersHorizontal, Stethoscope } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useTabUrl } from "@/hooks/useParamUrl";
import { belumDilayani } from "@/lib/antrean/pengaturan/pengaturan";
import {
  Catatan,
  DeretTab,
  Halaman,
  KepalaHalaman,
  KerangkaHalaman,
  SENTUH,
  type OpsiTab,
} from "../shared/antreanUi";
import { JadwalDokterTab } from "./JadwalDokterTab";
import { PemetaanPoliTab } from "./PemetaanPoliTab";
import { PosLoketTab } from "./PosLoketTab";
import { StrukTab } from "./StrukTab";
import { usePengaturan, type DataPengaturan } from "./usePengaturan";

const TAB = ["pos", "poli", "jadwal", "struk"] as const;
type TabPengaturan = (typeof TAB)[number];

const TAB_ADMIN: readonly TabPengaturan[] = ["pos", "poli"];

function deretTab({ pos, poli }: DataPengaturan): OpsiTab<TabPengaturan>[] {
  const belum = poli.filter((p) => belumDilayani(pos, p)).length;
  return [
    {
      value: "pos",
      label: "Pos dan loket",
      ikon: MapPin,
      lencana: { teks: pos.length, tone: "slate", ket: "pos" },
    },
    {
      value: "poli",
      label: "Poli",
      ikon: Stethoscope,
      lencana: belum > 0 ? { teks: belum, tone: "amber", ket: "poli belum dilayani pos mana pun" } : undefined,
    },
    { value: "jadwal", label: "Jadwal dokter", ikon: CalendarClock },
    { value: "struk", label: "Struk", ikon: Printer },
  ];
}

export function PengaturanPage() {
  const can = useCan();
  const [tab, setTab] = useTabUrl(TAB);
  const { data, galat, memuat, muat, kirim, boleh } = usePengaturan();

  if (data === null && galat === null) return <KerangkaHalaman />;

  return (
    <Halaman>
      <KepalaHalaman
        ikon={SlidersHorizontal}
        judul="Pengaturan"
        deskripsi="Pos, loket, poli yang dilayani, jadwal dokter, dan struk"
      >
        {can("master.mapping", "read") && (
          <Button asChild variant="ghost" size="xs" className={SENTUH}>
            <Link href="/ehis-master/mapping?sub=rbac">
              <ShieldCheck aria-hidden="true" />
              Hak akses
            </Link>
          </Button>
        )}
        <Button variant="ghost" size="xs" className={SENTUH} disabled={memuat} onClick={() => void muat()}>
          <RotateCcw aria-hidden="true" />
          Muat ulang
        </Button>
      </KepalaHalaman>

      {galat && <GalatSederhana judul="Pengaturan belum termuat" pesan={galat} onUlang={() => void muat()} />}
      {data && (
        <Tabs value={tab} onValueChange={setTab} activationMode="manual" className="gap-4">
          <DeretTab label="Bagian pengaturan" opsi={deretTab(data)} />
          {!boleh.ubah && TAB_ADMIN.includes(tab) && (
            <Catatan>Anda bisa melihat pengaturan ini. Perubahan dilakukan oleh admin.</Catatan>
          )}
          <TabsContent value="pos">
            <PosLoketTab data={data} kirim={kirim} boleh={boleh} onAturPoli={() => setTab("poli")} />
          </TabsContent>
          <TabsContent value="poli">
            <PemetaanPoliTab data={data} kirim={kirim} boleh={boleh} onTambahPos={() => setTab("pos")} />
          </TabsContent>
          <TabsContent value="jadwal">
            <JadwalDokterTab />
          </TabsContent>
          <TabsContent value="struk">
            <StrukTab />
          </TabsContent>
        </Tabs>
      )}
    </Halaman>
  );
}
