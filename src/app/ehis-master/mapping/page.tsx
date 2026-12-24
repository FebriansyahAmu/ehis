import type { Metadata } from "next";
import { Suspense } from "react";
import MappingHubPage from "@/components/master/mapping/MappingHubPage";
import { siapkanMuatAwal } from "@/lib/auth/muatAwal";
import { requireNavMenu } from "@/lib/auth/requireNavMenu";
import { masterNav } from "@/lib/navigation";
import { dokterService } from "@/lib/services/dokterService";
import { bmhpService } from "@/lib/services/master/bmhpService";
import { formulariumBmhpService } from "@/lib/services/master/formulariumBmhpService";
import { formulariumService } from "@/lib/services/master/formulariumService";
import { labTestService } from "@/lib/services/master/labTestService";
import { layananUnitLabService } from "@/lib/services/master/layananUnitLabService";
import { layananUnitRadService } from "@/lib/services/master/layananUnitRadService";
import { layananUnitService } from "@/lib/services/master/layananUnitService";
import { obatService } from "@/lib/services/master/obatService";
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
    tindakan, lab, rad, obat, bmhp,
    layanan, layananLab, layananRad, formularium, formulariumBmhp,
    tarif, tarifLab, tarifRad,
  ] = await Promise.all([
    muat("master.ruangan", (actor) => ruanganService.getTree(actor)),
    muat("master.dokter", () => dokterService.listDokter({ limit: 50 })),
    muat("master.pegawai", () => pegawaiService.listPegawai({ aktif: "true", limit: 50 })),
    muat("master.penugasan-ruangan", () => penugasanRuanganService.listPenugasan({ limit: 100 })),
    muat("master.katalog", () => tindakanService.list({ limit: 200 })),
    muat("master.katalog", () => labTestService.list({ status: "Aktif", limit: 200 })),
    muat("master.katalog", () => radCatalogService.list({ status: "Aktif", limit: 500 })),
    muat("master.katalog", () => obatService.list({ limit: 300 })),
    muat("master.katalog", () => bmhpService.list({ limit: 300 })),
    muat("master.mapping", () => layananUnitService.list({ limit: 1000 })),
    muat("master.mapping", () => layananUnitLabService.list({ limit: 1000 })),
    muat("master.mapping", () => layananUnitRadService.list({ limit: 1000 })),
    muat("master.mapping", () => formulariumService.list({ limit: 2000 })),
    muat("master.mapping", () => formulariumBmhpService.list({ limit: 2000 })),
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
        initialLayanan={layanan?.items}
        initialLayananLab={layananLab?.items}
        initialLayananRad={layananRad?.items}
        initialTarif={tarif?.items}
        initialTarifLab={tarifLab?.items}
        initialTarifRad={tarifRad?.items}
        initialObat={obat?.items}
        initialFormularium={formularium?.items}
        initialBmhp={bmhp?.items}
        initialFormulariumBmhp={formulariumBmhp?.items}
      />
    </Suspense>
  );
}
