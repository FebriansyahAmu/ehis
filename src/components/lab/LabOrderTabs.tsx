"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  FlaskConical, Award, History,
  ClipboardList, TrendingUp, Activity, PlusCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { TandaDrafTab } from "@/components/shared/draf/TandaDrafTab";
import { useKirimanTersimpan } from "@/hooks/useKirimanTersimpan";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { type LabOrder, type LabStatus, LAB_STATUS_CFG } from "./labShared";
import { DRAF_HASIL, bisaDiisi } from "./tabs/proses/isianHasil";
import { DRAF_VALIDASI, bisaDivalidasi, catatanTersimpan } from "./tabs/validasi/isianValidasi";

import ProsesSampelPane from "./tabs/proses/ProsesSampelPane";
import ValidasiPane   from "./tabs/ValidasiPane";
import RiwayatPane    from "./tabs/RiwayatPane";
import { TrenPane } from "./tabs/tren/TrenPane";
import { PoctPane } from "./tabs/poct/PoctPane";
import { TambahanPane } from "./tabs/tambahan/TambahanPane";

// ── Tab definitions ───────────────────────────────────────

type TabId = "proses" | "validasi" | "trend" | "poct" | "tambahan" | "riwayat";

interface TabDef {
  id:    TabId;
  label: string;
  icon:  LucideIcon;
  step?: number;
  group: "workflow" | "klinis" | "dokumen";
  draf?: readonly AcuanDraf[];
}

const INGATAN_TAB = makeIngatan<TabId>({ maks: 8 });

const TABS: TabDef[] = [
  // Penerimaan + entry hasil = satu tab berlangkah (dikerjakan analis yang sama, berurutan).
  // Validasi tetap terpisah: peran & kewenangan berbeda (dokter penanggung jawab Lab).
  { id: "proses",     label: "Penerimaan & hasil", icon: FlaskConical, step: 1, group: "workflow", draf: [DRAF_HASIL] },
  { id: "validasi",   label: "Validasi",    icon: Award,        step: 2, group: "workflow", draf: [DRAF_VALIDASI] },
  { id: "trend",      label: "Tren hasil",            icon: TrendingUp,            group: "klinis"   },
  { id: "poct",       label: "POCT di ruangan",       icon: Activity,              group: "klinis"   },
  { id: "tambahan",   label: "Pemeriksaan tambahan",  icon: PlusCircle,            group: "klinis"   },
  { id: "riwayat",    label: "Riwayat & Cetak",       icon: History,               group: "dokumen"  },
];

/** Posisi alur kerja dari status order: 1 proses sampel · 2 validasi · 3 selesai. */
function langkahKini(status: LabStatus): number {
  if (status === "Selesai") return 3;
  if (status === "Divalidasi") return 2;
  return 1;
}

/** Tab pembuka sesuai status: menunggu validasi → Validasi, selesai → Riwayat & cetak. */
function tabAwal(status: LabStatus): TabId {
  if (status === "Divalidasi") return "validasi";
  if (status === "Selesai") return "riwayat";
  return "proses";
}

// ── Nav Item ──────────────────────────────────────────────

function NavItem({ tab, subjek, active, onClick, currentStep }: {
  tab: TabDef; subjek: string; active: boolean; onClick: () => void; currentStep: number;
}) {
  const Icon        = tab.icon;
  const isCompleted = tab.step !== undefined && tab.step < currentStep;
  const isCurrent   = tab.step !== undefined && tab.step === currentStep;

  return (
    <button
      onClick={onClick}
      className={cn(
        "mx-2 flex w-[calc(100%-16px)] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12px] font-medium transition-all duration-150",
        active
          ? "bg-sky-600 text-white shadow-sm shadow-sky-200"
          : isCompleted
            ? "text-emerald-600 hover:bg-emerald-50"
            : "text-slate-500 hover:bg-sky-50 hover:text-sky-700",
      )}
    >
      <Icon size={13} className="shrink-0" />
      <span className="flex-1 truncate">{tab.label}</span>
      <TandaDrafTab draf={tab.draf} subjek={subjek} />

      {tab.step && (
        <span className={cn(
          "ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold",
          active      ? "bg-white/20 text-white" :
          isCompleted ? "bg-emerald-100 text-emerald-700" :
          isCurrent   ? "bg-sky-100 text-sky-700" :
          "bg-slate-100 text-slate-400",
        )}>
          {isCompleted ? "✓" : tab.step}
        </span>
      )}

      {active && !tab.step && (
        <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-white/60" />
      )}
    </button>
  );
}

// ── Divider ───────────────────────────────────────────────

function NavDivider({ label }: { label: string }) {
  return (
    <div className="mx-3 my-2 flex items-center gap-2">
      <div className="h-px flex-1 bg-slate-100" />
      <span className="text-[9px] font-bold uppercase tracking-widest text-slate-300">{label}</span>
      <div className="h-px flex-1 bg-slate-100" />
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────

export default function LabOrderTabs({ order, onRefresh }: { order: LabOrder; onRefresh: () => Promise<void> }) {
  const [active, setActive] = useNilaiIngat<TabId>(INGATAN_TAB, `${order.id}:${order.status}`, tabAwal(order.status));
  const tidakBisaDisimpan = [...(bisaDiisi(order) ? [] : [DRAF_HASIL]), ...(bisaDivalidasi(order) ? [] : [DRAF_VALIDASI])];

  useKirimanTersimpan({ draf: DRAF_HASIL, subjek: order.id, nama: "Hasil" }, (id) => id === order.hasilId);
  useKirimanTersimpan({ draf: DRAF_VALIDASI, subjek: order.id, nama: "Validasi" }, () => catatanTersimpan(order));

  const currentStep = langkahKini(order.status);

  const WORKFLOW = TABS.filter((t) => t.group === "workflow");
  const KLINIS   = TABS.filter((t) => t.group === "klinis");
  const DOKUMEN  = TABS.filter((t) => t.group === "dokumen");

  return (
    <div className="flex flex-1 flex-col overflow-hidden md:flex-row">

      {/* Mobile: horizontal scroll */}
      <nav
        className="flex shrink-0 overflow-x-auto border-b border-slate-200 bg-white px-2 md:hidden"
        aria-label="Navigasi lab order"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActive(tab.id)}
              className={cn(
                "my-1.5 flex shrink-0 flex-col items-center gap-1 rounded-lg px-3 py-2 text-[10px] font-semibold transition-all",
                active === tab.id
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-400 hover:bg-sky-50 hover:text-sky-600",
              )}
            >
              <Icon size={13} />
              {tab.label}
              <TandaDrafTab draf={tab.draf} subjek={order.id} />
            </button>
          );
        })}
      </nav>

      {/* Desktop: vertical left nav */}
      <nav
        className="hidden w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white py-3 md:flex md:flex-col"
        aria-label="Navigasi lab order"
      >
        {/* Branded header */}
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-sky-600 px-3 py-2.5 shadow-sm">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <ClipboardList size={13} className="text-white" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-sky-200">Laboratorium</p>
              <p className="text-xs font-bold leading-none text-white">Proses Order</p>
            </div>
          </div>
        </div>

        {/* Status chip */}
        <div className="mb-2 px-3">
          <div className={cn(
            "flex items-center gap-2 rounded-lg px-2.5 py-1.5",
            LAB_STATUS_CFG[order.status].badge,
          )}>
            <span className={cn("h-1.5 w-1.5 rounded-full", LAB_STATUS_CFG[order.status].dot)} />
            <span className="text-[11px] font-semibold">{LAB_STATUS_CFG[order.status].label}</span>
          </div>
        </div>

        {/* Workflow group */}
        <div className="mb-1">
          <p className="mb-1 px-4 text-[9px] font-bold uppercase tracking-widest text-slate-400">Proses Lab</p>
          {WORKFLOW.map((tab) => (
            <NavItem
              key={tab.id} tab={tab} subjek={order.id}
              active={active === tab.id}
              onClick={() => setActive(tab.id)}
              currentStep={currentStep}
            />
          ))}
        </div>

        <NavDivider label="Klinis" />

        {/* Klinis group */}
        <div className="mb-1">
          {KLINIS.map((tab) => (
            <NavItem
              key={tab.id} tab={tab} subjek={order.id}
              active={active === tab.id}
              onClick={() => setActive(tab.id)}
              currentStep={currentStep}
            />
          ))}
        </div>

        <NavDivider label="Dokumen" />

        {/* Dokumen group */}
        <div>
          {DOKUMEN.map((tab) => (
            <NavItem
              key={tab.id} tab={tab} subjek={order.id}
              active={active === tab.id}
              onClick={() => setActive(tab.id)}
              currentStep={currentStep}
            />
          ))}
        </div>
      </nav>

      {/* Content */}
      <main className="relative flex-1 overflow-y-auto bg-slate-50 p-4 md:p-5">
        <DrafTerkunci
          draf={tidakBisaDisimpan}
          subjek={order.id}
          alasan="Order ini sudah diproses, jadi isian ini tidak bisa disimpan lagi."
          className="mb-3"
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${active}-${order.status}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
          >
            {active === "proses"     && <ProsesSampelPane order={order} onStatusChange={onRefresh} onBukaValidasi={() => setActive("validasi")} />}
            {active === "validasi"   && <ValidasiPane    order={order} onStatusChange={onRefresh} />}
            {active === "trend"      && <TrenPane labOrderId={order.id} />}
            {active === "poct"       && <PoctPane labOrderId={order.id} />}
            {active === "tambahan"   && <TambahanPane labOrderId={order.id} />}
            {active === "riwayat"    && <RiwayatPane     order={order} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
