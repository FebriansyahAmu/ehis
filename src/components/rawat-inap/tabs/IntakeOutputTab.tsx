"use client";

// Tab Intake/Output (Balance Cairan, SNARS PP). DB-wired (medicalrecord.IntakeOutput +
// IntakeOutputTarget via /kunjungan/:id/intake-output, gate clinical.rekammedis). Pasien NYATA
// (UUID) persist per-aksi (entri append + soft-delete · target latest-wins); pasien demo
// (non-UUID) = state lokal efemeral. Pencatat/updatedBy = user login (server otoritatif).

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, BarChart2, History, Droplets } from "lucide-react";
import type { IOEntry, IOTargetDPJP, RawatInapPatientDetail } from "@/lib/data";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { useVitalTerakhir } from "@/components/shared/medical-records/ttv/useVitalTerakhir";
import { Skeleton } from "@/components/ui/skeleton";
import { localYmd } from "@/lib/time/localTime";
import {
  getIntakeOutput, addIOEntry, deleteIOEntry, setIOTarget,
} from "@/lib/api/intakeOutput/intakeOutput";

import EntriPane    from "./intakeOutput/EntriPane";
import RingkasanPane from "./intakeOutput/RingkasanPane";
import RiwayatPane  from "./intakeOutput/RiwayatPane";

// ── Sub-tab definition ───────────────────────────────────────

type SubTab = "entri" | "ringkasan" | "riwayat";

const SUB_TABS: { id: SubTab; label: string; Icon: IconComponent }[] = [
  { id: "entri",     label: "Entri",     Icon: Plus      },
  { id: "ringkasan", label: "Ringkasan", Icon: BarChart2  },
  { id: "riwayat",   label: "Riwayat",   Icon: History    },
];

// ── Helpers ──────────────────────────────────────────────────

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function genId(): string {
  return `io-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

// ── Main ─────────────────────────────────────────────────────

export default function IntakeOutputTab({ patient }: { patient: RawatInapPatientDetail }) {
  const kunjunganId = patient.id;
  const isPersisted = UUID_RE.test(kunjunganId);

  const [active,     setActive]     = useState<SubTab>("entri");
  const [entries,    setEntries]    = useState<IOEntry[]>(isPersisted ? [] : (patient.intakeOutput?.entries ?? []));
  const [targetDPJP, setTargetDPJP] = useState<IOTargetDPJP | undefined>(isPersisted ? undefined : patient.intakeOutput?.targetDPJP);

  // Muat entri + target (kunjungan UUID). Demo → state awal dari mock.
  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    getIntakeOutput(kunjunganId, ac.signal)
      .then((dto) => { setEntries(dto.entries); setTargetDPJP(dto.target ?? undefined); })
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        toast.error("Gagal memuat intake/output", e instanceof ApiError ? e.message : undefined);
      });
    return () => ac.abort();
  }, [kunjunganId, isPersisted]);

  const { riwayat, dimuat, galat: galatVital, muat: muatVital } = useVitalTerakhir(kunjunganId);
  const contoh       = patient.vitalSigns ? [{ tanggal: "", vitalSigns: patient.vitalSigns }] : [];
  const pengukuran   = isPersisted ? riwayat : contoh;
  const menungguVital = !dimuat && !galatVital;

  const today        = localYmd(new Date());
  const todayEntries = entries.filter((e) => e.tanggal === today);
  const totalEntries = entries.length;

  async function handleAdd(entry: Omit<IOEntry, "id">) {
    if (!isPersisted) {
      setEntries((prev) => [...prev, { id: genId(), ...entry }]);
      return;
    }
    try {
      const dto = await addIOEntry(kunjunganId, {
        waktu: `${entry.tanggal}T${entry.waktu}`, // datetime-local wall-clock
        shift: entry.shift,
        tipe: entry.tipe,
        kategori: entry.kategori,
        subKategori: entry.subKategori,
        volume: entry.volume,
        catatan: entry.catatan,
        pencatat: undefined, // server otoritatif dari actor (user login)
      });
      setEntries((prev) => [...prev, dto]);
      if (dto.tanggal !== today) toast.success("Entri tersimpan untuk kemarin", `Pukul ${dto.waktu}. Lihat di Riwayat.`);
    } catch (e) {
      toast.error("Gagal menyimpan entri", e instanceof ApiError ? e.message : undefined);
    }
  }

  function handleRemove(id: string) {
    if (!isPersisted) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      return;
    }
    const snapshot = entries;
    setEntries((prev) => prev.filter((e) => e.id !== id)); // optimistik
    deleteIOEntry(kunjunganId, id).catch((e) => {
      toast.error("Gagal menghapus entri", e instanceof ApiError ? e.message : undefined);
      setEntries(snapshot); // rekonsiliasi
    });
  }

  async function handleTargetChange(t: IOTargetDPJP) {
    if (!isPersisted) { setTargetDPJP(t); return; }
    try {
      const dto = await setIOTarget(kunjunganId, {
        restriksiIntake: t.restriksiIntake,
        targetBalance: t.targetBalance,
        catatan: t.catatan,
        updatedBy: undefined, // server otoritatif dari actor
      });
      setTargetDPJP(dto);
    } catch (e) {
      toast.error("Gagal menyimpan target", e instanceof ApiError ? e.message : undefined);
    }
  }

  return (
    <div className="flex flex-col gap-3">

      {/* ── Header bar ── */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <Droplets size={16} className="text-sky-500" />
        <span className="text-sm font-semibold text-slate-700">Intake / Output</span>
        <span className="text-slate-300">·</span>
        <span className="text-xs text-slate-400">Balance Cairan · SNARS PP</span>
        {totalEntries > 0 && (
          <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
            {totalEntries} entri
          </span>
        )}
      </div>

      {/* ── Sub-tab nav ── */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex overflow-x-auto">
          {SUB_TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActive(id)}
              className={cn(
                "relative flex shrink-0 cursor-pointer items-center gap-1.5 px-5 py-3 text-xs font-medium transition-colors",
                active === id ? "text-indigo-700" : "text-slate-500 hover:text-slate-700",
              )}
            >
              <Icon size={13} aria-hidden />
              {label}
              {id === "entri" && todayEntries.length > 0 && (
                <span className="ml-1 rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                  {todayEntries.length}
                </span>
              )}
              {id === "riwayat" && totalEntries > 0 && (
                <span className="ml-1 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                  {totalEntries}
                </span>
              )}
              {active === id && (
                <motion.div
                  layoutId="io-underline"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Content ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={active}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.14 }}
          className="flex flex-col gap-3"
        >
          {active === "entri" && (
            <EntriPane
              todayEntries={todayEntries}
              onAdd={handleAdd}
              onRemove={handleRemove}
            />
          )}

          {active !== "entri" && (
            <GalatMuatan
              sebutan="Berat badan dan suhu untuk IWL"
              adaData={dimuat}
              galat={galatVital}
              onUlang={() => void muatVital()}
            />
          )}
          {active !== "entri" && menungguVital && <Skeleton className="h-64 rounded-xl" />}

          {active === "ringkasan" && !menungguVital && (
            <RingkasanPane
              entries={entries}
              pengukuran={pengukuran}
              targetDPJP={targetDPJP}
              onTargetChange={handleTargetChange}
            />
          )}

          {active === "riwayat" && !menungguVital && (
            <RiwayatPane
              entries={entries}
              pengukuran={pengukuran}
              admitDate={patient.admitDate}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
