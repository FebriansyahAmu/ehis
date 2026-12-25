"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Pill, FileText, Activity, ShieldAlert, ClipboardList, ClipboardCheck, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  mapDbResepOrder,
  type FarmasiOrder, type TelaahData,
  type FarmasiOrderItem, type SerahTerima, type CatatanFarmasi,
} from "./farmasiShared";
import { telaahFarmasiResep, dispensingFarmasiResep, type FarmasiDispensingBody, type FarmasiTelaahBody } from "@/lib/api/resep/resep";
import { toast } from "@/lib/ui/toastStore";
import { kirimPasti, pesanKirim } from "@/lib/draf/kirimPasti";
import CPPTTab           from "@/components/shared/medical-records/CPPTTab";
import RekonsiliasTab    from "@/components/shared/medical-records/RekonsiliasTab";
import { DRAF_CPPT }      from "@/components/shared/medical-records/cppt/drafCppt";
import { TandaDrafTab }   from "@/components/shared/draf/TandaDrafTab";
import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import type { RekonContext } from "@/components/shared/medical-records/rekonsiliasi/rekonsiliasiShared";
import { useKirimanTersimpan } from "@/hooks/useKirimanTersimpan";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { makeIngatan }   from "@/lib/ingatan/ingatan";
import LayananFarmasiTab from "./tabs/LayananFarmasiTab";
import { DRAF_SERAH }    from "./tabs/layananFarmasi/dispensing/isianSerah";
import { DRAF_TELAAH }   from "./tabs/layananFarmasi/telaah/isianTelaah";
import PTOPane           from "./tabs/PTOPane";
import MESOPane          from "./tabs/MESOPane";
import DRPPane           from "./tabs/DRPPane";

// ── Tab definitions ───────────────────────────────────────

type TabId = "layanan" | "cppt" | "rekonsiliasi" | "pto" | "meso" | "drp";

interface TabDef { id: TabId; label: string; icon: LucideIcon; group: "workflow" | "klinis"; draf?: readonly AcuanDraf[] }

const INGATAN_TAB = makeIngatan<TabId>({ maks: 8 });

const TABS: TabDef[] = [
  { id: "layanan",      label: "Layanan Farmasi",      icon: Pill,           group: "workflow", draf: [DRAF_TELAAH, DRAF_SERAH] },
  { id: "cppt",         label: "CPPT Apoteker",         icon: FileText,       group: "workflow", draf: [DRAF_CPPT] },
  { id: "rekonsiliasi", label: "Rekonsiliasi Obat",     icon: ClipboardCheck, group: "workflow" },
  { id: "pto",          label: "Monitoring Terapi",     icon: Activity,       group: "klinis"  },
  { id: "meso",         label: "Pelaporan ESO",          icon: ShieldAlert,    group: "klinis"  },
  { id: "drp",          label: "Masalah Terkait Obat",  icon: ClipboardList,  group: "klinis"  },
];

const subjekDraf = (tab: TabId, order: FarmasiOrder): string => (tab === "layanan" ? order.id : order.kunjunganId ?? "");

/** Konteks rekonsiliasi dari unit asal order (location yang meng-order obat). */
function rekonContextFor(unit: FarmasiOrder["unit"]): RekonContext {
  return unit === "IGD" ? "igd" : "ri";
}

// ── Nav item ──────────────────────────────────────────────

function NavItem({ tab, subjek, active, onClick }: { tab: TabDef; subjek: string; active: boolean; onClick: () => void }) {
  const Icon = tab.icon;
  return (
    <button
      onClick={onClick}
      className={cn(
        "mx-2 flex w-[calc(100%-16px)] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-all duration-150",
        active
          ? "bg-sky-600 text-white shadow-sm shadow-sky-200"
          : "text-slate-500 hover:bg-sky-50 hover:text-sky-700",
      )}
    >
      <Icon size={14} className="shrink-0" />
      <span className="truncate">{tab.label}</span>
      <TandaDrafTab draf={tab.draf} subjek={subjek} />
    </button>
  );
}

function GroupSeparator({ label }: { label: string }) {
  return (
    <p className="mb-1 mt-3 px-4 text-[9px] font-bold uppercase tracking-widest text-slate-400">
      {label}
    </p>
  );
}

// ── Callback types ────────────────────────────────────────

export interface FarmasiOrderCallbacks {
  /** Resolve true bila tersimpan (galat sudah ditampilkan lewat toast). */
  onTelaahSubmit:     (orderId: string, data: TelaahData) => Promise<boolean>;
  onDispensasiSubmit: (orderId: string, items: FarmasiOrderItem[], serahTerima: SerahTerima) => Promise<boolean>;
  onCatatanAdd:       (orderId: string, catatan: CatatanFarmasi) => void;
}

// ── Main ──────────────────────────────────────────────────

export default function FarmasiOrderTabs({
  order,
  onOrderChange,
  onGagal,
}: {
  order: FarmasiOrder;
  onOrderChange: (o: FarmasiOrder) => void;
  onGagal: () => void;
}) {
  const [active, setActive] = useNilaiIngat<TabId>(INGATAN_TAB, order.id, "layanan");
  useKirimanTersimpan({ draf: DRAF_TELAAH, subjek: order.id, nama: "Telaah" }, (id) => id === order.telaah?.id);
  useKirimanTersimpan({ draf: DRAF_SERAH, subjek: order.id, nama: "Penyerahan obat" }, (id) => id === order.serahTerima?.id);

  // Transisi status persist ke DB (medicalrecord.ResepOrder). Snapshot telaah/serah/lot
  // di-overlay client-side (fondasi: belum dipersist) agar tampil selama sesi. mapDbResepOrder
  // membangun ulang order dari DTO segar → overlay data isian + catatan yang sudah ada.

  async function handleTelaahSubmit(id: string, data: TelaahData): Promise<boolean> {
    try {
      const body: FarmasiTelaahBody = {
        result:            data.result,
        alasanKembali:     data.alasanKembali,
        catatan:           data.catatan,
        answers:           data.answers,
        lulusAdministrasi: data.checks.administratif,
        lulusFarmasetik:   data.checks.farmasetis,
        lulusKlinis:       data.checks.klinis,
        substitusi:        data.substitusi,
        lasaKonfirmasi:    data.lasaKonfirmasi,
      };
      const dto = await kirimPasti(DRAF_TELAAH.kunci(id), body, (isi, idPermintaan) => telaahFarmasiResep(id, isi, idPermintaan));
      onOrderChange({ ...mapDbResepOrder(dto), catatan: order.catatan }); // telaah ikut dari DTO
      if (data.result === "Disetujui") {
        toast.success("Resep ditelaah", "Siap dispensasi & serah");
      } else {
        toast.success("Resep dikembalikan", "Dikembalikan ke DPJP");
      }
      return true;
    } catch (e) {
      toast.error("Telaah belum tersimpan", pesanKirim(e));
      onGagal();
      return false;
    }
  }

  async function handleDispensasiSubmit(id: string, items: FarmasiOrderItem[], serahTerima: SerahTerima): Promise<boolean> {
    try {
      const body: FarmasiDispensingBody = {
        edukasi:           serahTerima.edukasi,
        semuaLabelDicetak: serahTerima.semuaLabelDicetak,
        lasaKonfirmasi:    serahTerima.lasaKonfirmasi,
        petugas2Nar:       serahTerima.petugas2NAR,
        narDoubleCheck:    serahTerima.narDoubleCheck,
      };
      const dto  = await kirimPasti(DRAF_SERAH.kunci(id), body, (isi, idPermintaan) => dispensingFarmasiResep(id, isi, idPermintaan));
      const next: FarmasiOrder = {
        ...mapDbResepOrder(dto),
        items, serahTerima, telaah: order.telaah, catatan: order.catatan,
      };
      onOrderChange(next);
      // Billing = PROYEKSI order server-side (billingProjectionService) → tak perlu ingest client.
      toast.success("Obat diserahkan", `${next.noOrder} selesai`);
      return true;
    } catch (e) {
      toast.error("Penyerahan belum tercatat", pesanKirim(e));
      onGagal();
      return false;
    }
  }

  function handleCatatanAdd(_id: string, catatan: CatatanFarmasi) {
    onOrderChange({ ...order, catatan: [...(order.catatan ?? []), catatan] });
  }

  const callbacks: FarmasiOrderCallbacks = {
    onTelaahSubmit:     handleTelaahSubmit,
    onDispensasiSubmit: handleDispensasiSubmit,
    onCatatanAdd:       handleCatatanAdd,
  };

  return (
    <div className="flex min-h-0 flex-1">

      {/* ── Sidebar ── */}
      <nav
        className="flex w-52 shrink-0 flex-col overflow-y-auto border-r border-slate-100 bg-slate-50/60 pb-6"
        aria-label="Tab layanan farmasi"
      >
        <GroupSeparator label="Pelayanan Farmasi" />
        {TABS.filter((t) => t.group === "workflow").map((tab) => (
          <NavItem key={tab.id} tab={tab} subjek={subjekDraf(tab.id, order)} active={active === tab.id} onClick={() => setActive(tab.id)} />
        ))}
        <GroupSeparator label="Klinis" />
        {TABS.filter((t) => t.group === "klinis").map((tab) => (
          <NavItem key={tab.id} tab={tab} subjek={subjekDraf(tab.id, order)} active={active === tab.id} onClick={() => setActive(tab.id)} />
        ))}
      </nav>

      {/* ── Content ── */}
      {/* `relative`: tahan elemen absolute (input sr-only) di dalam area gulir — cegah shell ikut tergulir. */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1,  y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex-1 p-4 md:p-6"
          >
            {active === "layanan" && <LayananFarmasiTab order={order} callbacks={callbacks} />}
            {active === "cppt"    && <CPPTTab initialEntries={[]} showDate kunjunganId={order.kunjunganId} defaultProfesi="Apoteker" requiresVerification={order.unit !== "Rawat Jalan"} />}
            {active === "rekonsiliasi" && (
              <RekonsiliasTab
                patient={{ id: order.kunjunganId, noRM: order.noRM, name: order.namaPasien }}
                context={rekonContextFor(order.unit)}
              />
            )}
            {active === "pto"     && <PTOPane  items={order.items} noRM={order.noRM} />}
            {active === "meso"    && <MESOPane order={order} />}
            {active === "drp"     && <DRPPane  order={order} />}
          </motion.div>
        </AnimatePresence>
      </div>

    </div>
  );
}
