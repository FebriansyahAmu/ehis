import type { Metadata } from "next";
import { Suspense } from "react";
import MappingHubPage from "@/components/master/mapping/MappingHubPage";
import { siapkanMuatAwal } from "@/lib/auth/muatAwal";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { masterNav } from "@/lib/navigation";
import { dokterService } from "@/lib/services/dokterService";
import { labTestService } from "@/lib/services/master/labTestService";
import { radCatalogService } from "@/lib/services/master/radCatalogService";
import { tarifLabTestService } from "@/lib/services/master/tarifLabTestService";
import { tarifRadCatalogService } from "@/lib/services/master/tarifRadCatalogService";
import { tarifTindakanService } from "@/lib/services/master/tarifTindakanService";
import { tindakanService } from "@/lib/services/master/tindakanService";
import { pegawaiService } from "@/lib/services/pegawaiService";
import { penugasanRuanganService } from "@/lib/services/penugasanRuanganService";
import { ruanganService } from "@/lib/services/ruanganService";

export const metadata: Metadata = { title: "Mapping Hub — Master" };

export const dynamic = "force-dynamic";

export default async function Page() {
  await requireNavMenu(masterNav, "/ehis-master/mapping", "/ehis-master");
  const muat = await siapkanMuatAwal();

  const [
    pohon, dokter, pegawai, penugasan,
    tindakan, lab, rad,
    tarif, tarifLab, tarifRad,
  ] = await Promise.all([
    muat("master.ruangan", (actor) => ruanganService.getTree(actor)),
    muat("master.dokter", () => dokterService.listDokter({ limit: 50 })),
    muat("master.pegawai", () => pegawaiService.listPegawai({ aktif: "true", limit: 50 })),
    muat("master.penugasan-ruangan", () => penugasanRuanganService.listPenugasan({ limit: 100 })),
    muat("master.katalog", () => tindakanService.list({ limit: 200 })),
    muat("master.katalog", () => labTestService.list({ status: "Aktif", limit: 200 })),
    muat("master.katalog", () => radCatalogService.list({ status: "Aktif", limit: 500 })),
    muat("master.tarif", () => tarifTindakanService.list({ limit: 2000 })),
    muat("master.tarif", () => tarifLabTestService.list({ limit: 2000 })),
    muat("master.tarif", () => tarifRadCatalogService.list({ limit: 2000 })),
  ]);

  return (
    <Suspense fallback={null}>
      <MappingHubPage
        initialTree={pohon}
        initialDokters={dokter?.items}
        initialPegawai={pegawai?.items}
        initialPenugasan={penugasan?.items}
        initialTindakan={tindakan?.items}
        initialLab={lab?.items}
        initialRad={rad?.items}
        initialTarif={tarif?.items}
        initialTarifLab={tarifLab?.items}
        initialTarifRad={tarifRad?.items}
      />
    </Suspense>
  );
}
