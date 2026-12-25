"use client";

// Rangka detail order: navigasi (samping di layar lebar, geser di layar sempit) + area isi. Isi tiap tab
// dikirim lewat children oleh RadOrderWorkspace.

import type { ReactNode, Ref } from "react";
import {
  Camera, FileText,
  History, Radiation, Monitor, Syringe, type LucideIcon,
} from "lucide-react";
import { TandaDrafTab } from "@/components/shared/draf/TandaDrafTab";
import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import { cn } from "@/lib/utils";
import { DRAF_AKUISISI, DRAF_EKSPERTISE, DRAF_PEMBERIAN, DRAF_SKRINING } from "./detail/isianRad";
import { STATUS_RAD, statusTampil, sudahTerbit, type DetailRad, type TabRad } from "./detail/radDetail";

// ── Tab definitions ───────────────────────────────────────

interface TabDef {
  id:    TabRad;
  label: string;
  icon:  LucideIcon;
  step?: number;
  group: "workflow" | "klinis" | "dokumen";
  draf?: readonly AcuanDraf[];
}

const TABS: TabDef[] = [
  { id: "laporan",  label: "Verifikasi & Expertise", icon: FileText, step: 1, group: "workflow", draf: [DRAF_EKSPERTISE] },
  { id: "akuisisi", label: "Akuisisi & Dosis",       icon: Camera,   step: 2, group: "workflow", draf: [DRAF_AKUISISI] },
  { id: "citra",    label: "Image Viewer",           icon: Monitor,           group: "klinis"   },
  { id: "kontras",  label: "Alergi Kontras",         icon: Syringe,           group: "klinis",   draf: [DRAF_SKRINING, DRAF_PEMBERIAN] },
  { id: "riwayat",  label: "Riwayat & Cetak",        icon: History,           group: "dokumen"  },
];

const WORKFLOW = TABS.filter((t) => t.group === "workflow");
const KLINIS   = TABS.filter((t) => t.group === "klinis");
const DOKUMEN  = TABS.filter((t) => t.group === "dokumen");

// ── Nav Item ──────────────────────────────────────────────

function NavItem({ tab, subjek, active, onClick, isCompleted }: {
  tab: TabDef; subjek: string; active: boolean; onClick: () => void; isCompleted: boolean;
}) {
  const Icon = tab.icon;
  const isCurrent = tab.step === 1 && !isCompleted; // langkah wajib yang belum tuntas

  return (
    <button
      type="button"
      aria-current={active ? "true" : undefined}
      onClick={onClick}
      className={cn(
        "mx-2 flex w-[calc(100%-16px)] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[12px] font-medium transition-all duration-150",
        active
          ? "bg-teal-600 text-white shadow-sm shadow-teal-200"
          : isCompleted
            ? "text-emerald-600 hover:bg-emerald-50"
            : "text-slate-500 hover:bg-teal-50 hover:text-teal-700",
      )}
    >
      <Icon size={13} className="shrink-0" />
      <span className="flex-1 truncate">{tab.label}</span>
      <TandaDrafTab draf={tab.draf} subjek={subjek} />

      {tab.step && (
        <span className={cn(
          "ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold",
          active      ? "bg-white/20 text-white"          :
          isCompleted ? "bg-emerald-100 text-emerald-700" :
          isCurrent   ? "bg-teal-100 text-teal-700"       :
          "bg-slate-100 text-slate-400",
        )}>
          {isCompleted ? <><span aria-hidden="true">✓</span><span className="sr-only">selesai</span></> : tab.step}
        </span>
      )}
      {active && !tab.step && (
        <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-white/60" />
      )}
    </button>
  );
}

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

export default function RadOrderTabs({ detail, active, onTab, refIsi, children }: {
  detail: DetailRad;
  active: TabRad;
  onTab: (t: TabRad) => void;
  /** Kotak gulir area isi. */
  refIsi: Ref<HTMLElement>;
  children: ReactNode;
}) {
  const status = STATUS_RAD[statusTampil(detail.order.status)];
  const selesai = (id: TabRad) => (id === "laporan" ? sudahTerbit(detail.order.status) : id === "akuisisi" && detail.akuisisi !== null);
  const butir = (tab: TabDef) => (
    <NavItem key={tab.id} tab={tab} subjek={detail.order.id} active={active === tab.id} onClick={() => onTab(tab.id)} isCompleted={selesai(tab.id)} />
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden md:flex-row">

      {/* Mobile: horizontal scroll */}
      <nav
        className="flex shrink-0 overflow-x-auto border-b border-slate-200 bg-white px-2 md:hidden"
        aria-label="Navigasi rad order"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active === tab.id ? "true" : undefined}
              onClick={() => onTab(tab.id)}
              className={cn(
                "my-1.5 flex shrink-0 flex-col items-center gap-1 rounded-lg px-3 py-2 text-[10px] font-semibold transition-all",
                active === tab.id
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-400 hover:bg-teal-50 hover:text-teal-600",
              )}
            >
              <Icon size={13} />
              {tab.label}
              <TandaDrafTab draf={tab.draf} subjek={detail.order.id} />
            </button>
          );
        })}
      </nav>

      {/* Desktop: vertical left nav */}
      <nav
        className="hidden w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white py-3 md:flex md:flex-col"
        aria-label="Navigasi rad order"
      >
        {/* Branded header */}
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-teal-600 px-3 py-2.5 shadow-sm">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Radiation size={13} className="text-white" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-teal-200">Radiologi</p>
              <p className="text-xs font-bold leading-none text-white">Proses Order</p>
            </div>
          </div>
        </div>

        {/* Status chip */}
        <div className="mb-2 px-3">
          <div className={cn(
            "flex items-center gap-2 rounded-lg px-2.5 py-1.5",
            status.badge,
          )}>
            <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
            <span className="text-[11px] font-semibold">{status.label}</span>
          </div>
        </div>

        {/* Workflow group */}
        <div className="mb-1">
          <p className="mb-1 px-4 text-[9px] font-bold uppercase tracking-widest text-slate-400">Proses Radiologi</p>
          {WORKFLOW.map(butir)}
        </div>

        <NavDivider label="Klinis" />

        <div className="mb-1">
          {KLINIS.map(butir)}
        </div>

        <NavDivider label="Dokumen" />

        <div>
          {DOKUMEN.map(butir)}
        </div>
      </nav>

      {/* Content — padding di pembungkus dalam supaya bilah lengket menempel ke tepi */}
      <main ref={refIsi} data-accent="teal" className="relative min-h-0 min-w-0 flex-1 scroll-pb-16 overflow-y-auto bg-slate-50 text-foreground">
        <div className="p-4 md:p-5">{children}</div>
      </main>
    </div>
  );
}
