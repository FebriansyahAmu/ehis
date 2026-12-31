"use client";

import { ClipboardCheck } from "lucide-react";
import { Halaman, KepalaHalaman } from "@/components/antrean/shared/antreanUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { gantiParamUrl, useParamUrl } from "@/hooks/useParamUrl";
import type { KriteriaJenisDTO } from "@/lib/schemas/master/kriteriaIntensif";
import { IsiJenis } from "./IsiJenis";
import { PilihJenis } from "./PilihJenis";
import { useKriteriaIntensif } from "./useKriteriaIntensif";

export function KriteriaIntensifPage({ awal }: { awal: KriteriaJenisDTO[] | null }) {
  const { data, galat, muat, ...aksi } = useKriteriaIntensif(awal);
  const [diminta] = useParamUrl("jenis");
  const terpilih = data?.find((k) => k.jenis === diminta) ?? data?.find((k) => k.jumlahRuangan > 0) ?? data?.[0];

  return (
    <Halaman className="@container">
      <KepalaHalaman ikon={ClipboardCheck} judul="Kriteria Intensif" deskripsi="Syarat pasien masuk dan keluar ruangan intensif, dipakai langsung di rekam medis Perawatan Intensif." />
      {galat && <GalatSederhana judul="Kriteria tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
      {!data && !galat && <Skeleton aria-label="Memuat kriteria" className="h-96 rounded-xl" />}
      {data && terpilih && (
        <Tabs value={terpilih.jenis} onValueChange={(jenis) => gantiParamUrl({ jenis, lihat: null })} className="gap-4">
          <PilihJenis daftar={data} />
          <TabsContent value={terpilih.jenis} className="min-w-0">
            <IsiJenis key={terpilih.jenis} kriteria={terpilih} aksi={aksi} />
          </TabsContent>
        </Tabs>
      )}
    </Halaman>
  );
}
