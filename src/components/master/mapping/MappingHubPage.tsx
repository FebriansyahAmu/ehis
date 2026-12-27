"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useDiPeramban } from "@/hooks/useDiPeramban";
import { useParamUrl } from "@/hooks/useParamUrl";
import { cn } from "@/lib/utils";
import {
  SUBPAGE_REGISTRY, type SubpageKey, getSubpage,
} from "./mappingShared";
import type { AnyNode } from "@/components/master/ruangan/ruanganShared";
import type { DokterListItemDTO } from "@/lib/api/dokter";
import type { PegawaiListItemDTO } from "@/lib/api/pegawai";
import type { PenugasanRuanganDTO } from "@/lib/api/penugasanRuangan";
import type { TindakanDTO } from "@/lib/schemas/master/tindakan";
import type { LabTestDTO } from "@/lib/schemas/master/labTest";
import type { RadCatalogDTO } from "@/lib/schemas/master/radCatalog";
import type { TarifTindakanDTO } from "@/lib/schemas/master/tarifTindakan";
import type { TarifLabTestDTO } from "@/lib/schemas/master/tarifLabTest";
import type { TarifRadCatalogDTO } from "@/lib/schemas/master/tarifRadCatalog";
import type { ObatDTO } from "@/lib/schemas/master/obat";
import type { FormulariumEdgeDTO } from "@/lib/schemas/master/formularium";
import type { BmhpDTO } from "@/lib/schemas/master/bmhp";
import type { FormulariumBmhpEdgeDTO } from "@/lib/schemas/master/formulariumBmhp";
import MappingHubSidebar from "./MappingHubSidebar";
import SDMAssignmentPane from "./sdm/SDMAssignmentPane";
import KewenanganPane from "./kewenangan/KewenanganPane";
import LayananUnitPane from "./layanan/LayananUnitPane";
import TarifHubPane from "./tarif/TarifHubPane";
import KetersediaanFarmasiPane from "./formularium/KetersediaanFarmasiPane";
import PenjaminRuanganPane from "./penjamin-ruangan/PenjaminRuanganPane";
import DpjpBpjsPane from "./dpjp/DpjpBpjsPane";
import RBACPane from "./rbac/RBACPane";
import ComingSoonPane from "./ComingSoonPane";
import DensityToggle, { useDensity } from "./DensityToggle";

// ── Skeleton ───────────────────────────────────────────────

function Bone({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-100", className)} />;
}

function PageSkeleton() {
  return (
    <div className="flex h-full flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <Bone className="h-4 w-44" />
          <Bone className="h-3 w-72" />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 gap-4">
        <Bone className="h-full w-65" />
        <Bone className="h-full flex-1" />
      </div>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────

interface MappingHubPageProps {
  /** Tree Ruangan dari SSR — diteruskan ke SDM Assignment (API-RULES §6.1). */
  initialTree?: AnyNode[];
  /** Daftar dokter dari SSR — diteruskan ke SDM Assignment (roster). */
  initialDokters?: DokterListItemDTO[];
  /** Daftar pegawai aktif dari SSR — diteruskan ke SDM Assignment (roster non-dokter). */
  initialPegawai?: PegawaiListItemDTO[];
  /** Penugasan ruangan dari SSR — diteruskan ke SDM Assignment (assignment map). */
  initialPenugasan?: PenugasanRuanganDTO[];
  initialTindakan?: TindakanDTO[];
  initialLab?: LabTestDTO[];
  initialRad?: RadCatalogDTO[];
  /** Edge tarif tindakan dari SSR — diteruskan ke Tarif Matrix (seed map persist). */
  initialTarif?: TarifTindakanDTO[];
  /** Edge tarif lab dari SSR — diteruskan ke Tarif Matrix grup Lab (seed map persist). */
  initialTarifLab?: TarifLabTestDTO[];
  /** Edge tarif rad dari SSR — diteruskan ke Tarif Matrix grup Rad (seed map persist). */
  initialTarifRad?: TarifRadCatalogDTO[];
  /** Katalog obat dari SSR — diteruskan ke Ketersediaan Farmasi sub Obat (baris matrix). */
  initialObat?: ObatDTO[];
  /** Edge formularium Obat dari SSR — diteruskan ke Ketersediaan Farmasi sub Obat (seed map). */
  initialFormularium?: FormulariumEdgeDTO[];
  /** Katalog BMHP dari SSR — diteruskan ke Ketersediaan Farmasi sub BMHP (baris matrix). */
  initialBmhp?: BmhpDTO[];
  /** Edge ketersediaan BMHP dari SSR — diteruskan ke Ketersediaan Farmasi sub BMHP (seed map). */
  initialFormulariumBmhp?: FormulariumBmhpEdgeDTO[];
}

export default function MappingHubPage(props: MappingHubPageProps) {
  const [sub, setSub] = useParamUrl("sub");
  const activeKey = SUBPAGE_REGISTRY.find((s) => s.key === sub)?.key ?? "sdm";
  const loaded = useDiPeramban();
  const { density, setDensity, mounted } = useDensity();

  // Hindari flash dengan default density saat server-side / sebelum mount
  const dataDensity = mounted ? density : "comfortable";

  return (
    <div data-density={dataDensity} className="flex h-full flex-col">
      <AnimatePresence mode="wait">
        {!loaded ? (
          <motion.div key="skel" exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="h-full">
            <PageSkeleton />
          </motion.div>
        ) : (
          <motion.div
            key="page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
            className="flex h-full flex-col gap-4 p-6"
          >
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex shrink-0 items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="m-mini font-semibold uppercase tracking-widest text-teal-600">
                  EHIS Master
                </p>
                <h1 className="mt-0.5 m-lg font-bold text-slate-900">Mapping Hub</h1>
                <p className="mt-0.5 m-xs text-slate-500">
                  Satu pintu untuk mengelola semua relasi antar entitas master — penugasan SDM,
                  kewenangan klinis, tarif, dan formularium.
                </p>
              </div>
              <DensityToggle density={density} onChange={setDensity} />
            </motion.div>

            {/* Body: Sidebar + Content */}
            <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
              <MappingHubSidebar activeKey={activeKey} onSelect={setSub} />

              <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeKey}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className="flex min-h-0 flex-1 flex-col"
                  >
                    {renderPane(activeKey, props)}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function renderPane(key: SubpageKey, props: MappingHubPageProps) {
  if (key === "sdm")
    return <SDMAssignmentPane initialTree={props.initialTree} initialDokters={props.initialDokters} initialPegawai={props.initialPegawai} initialPenugasan={props.initialPenugasan} />;
  if (key === "kewenangan")  return <KewenanganPane initialDokters={props.initialDokters} />;
  if (key === "layanan")     return <LayananUnitPane />;
  if (key === "tarif")       return <TarifHubPane tindakan={props.initialTindakan} lab={props.initialLab} rad={props.initialRad} tree={props.initialTree} tarif={props.initialTarif} tarifLab={props.initialTarifLab} tarifRad={props.initialTarifRad} />;
  if (key === "formularium") return <KetersediaanFarmasiPane obat={props.initialObat} formularium={props.initialFormularium} bmhp={props.initialBmhp} formulariumBmhp={props.initialFormulariumBmhp} tree={props.initialTree} />;
  if (key === "penjamin-ruangan") return <PenjaminRuanganPane />;
  if (key === "dpjp-bpjs")   return <DpjpBpjsPane />;
  if (key === "rbac")        return <RBACPane />;

  // Fallback (semua sub-page sekarang sudah ready)
  const config = getSubpage(key);
  return (
    <div className="flex min-h-0 flex-1 items-stretch overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <ComingSoonPane config={config} />
    </div>
  );
}

// Silence unused warning if registry shifts later
void SUBPAGE_REGISTRY;
