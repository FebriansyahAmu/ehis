"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, UserPlus, CalendarDays, BedDouble, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCan } from "@/components/auth/Can";
import { DRAF_PASIEN_BARU, SUBJEK_UMUM } from "@/components/registration/pasien-baru/isianPasienBaru";
import { PasienBaruModal } from "@/components/registration/pasien-baru/PasienBaruModal";
import { TandaDraf } from "@/components/shared/draf/TandaDraf";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import AdmisiRanapBoard from "@/components/registration/admisi/AdmisiRanapBoard";
import AdmisiRjBoard from "@/components/registration/admisi/AdmisiRjBoard";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useBelumSelesai } from "@/components/shared/kunjungan/useBelumSelesai";
import { useTabUrl } from "@/hooks/useParamUrl";
import { BelumSelesaiLoket } from "./BelumSelesaiLoket";

const TAB = ["ranap", "rj"] as const;
type AdmisiTab = (typeof TAB)[number];

const TABS: { id: AdmisiTab; label: string; icon: typeof BedDouble }[] = [
  { id: "ranap", label: "Admisi IGD & RI", icon: BedDouble },
  { id: "rj", label: "Admisi RJ", icon: Stethoscope },
];

// ── Aksi Cepat ─────────────────────────────────────────────

function QuickActions({ onDaftarBaru }: { onDaftarBaru: () => void }) {
  const can = useCan();
  const adaIsian = useAdaDraf(DRAF_PASIEN_BARU, SUBJEK_UMUM);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="mb-3 text-xs font-bold text-slate-800">Aksi Cepat</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button
          onClick={onDaftarBaru}
          className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-teal-600 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-700 active:scale-[0.98]"
        >
          <UserPlus size={13} className="shrink-0" />
          Daftar Pasien Baru
          {adaIsian && <TandaDraf />}
        </button>
        {can("antrean.antrean", "read") && (
          <Link
            href="/ehis-antrian/antrean"
            className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
          >
            <CalendarDays size={13} className="shrink-0" />
            Lihat antrean
          </Link>
        )}
        <Link
          href="/ehis-registration/pasien"
          className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
        >
          <Users size={13} className="shrink-0" />
          Daftar Semua Pasien
        </Link>
      </div>
    </div>
  );
}

// ── Tab Bar ────────────────────────────────────────────────

function TabBar({ active, belumSelesai, onChange }: { active: AdmisiTab; belumSelesai: string | null; onChange: (t: AdmisiTab) => void }) {
  return (
    <div className="inline-flex w-fit gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            className={cn(
              "relative flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              isActive ? "text-teal-700" : "text-slate-500 hover:text-slate-700",
            )}
          >
            {isActive && (
              <motion.span
                layoutId="admisi-tab-pill"
                className="absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-slate-200"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
              />
            )}
            <Icon size={13} className="relative z-10 shrink-0" />
            <span className="relative z-10">{label}</span>
            {id === "rj" && belumSelesai && (
              <span className="relative z-10 rounded-full bg-amber-100 px-1.5 text-[10px]/4 text-amber-800 tabular-nums">
                {belumSelesai}
                <span className="sr-only"> kunjungan belum ditutup</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────

export default function RegistrationBerandaPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useTabUrl(TAB);
  const { data: belumSelesai, galat, muat } = useBelumSelesai();
  const jumlah = belumSelesai?.daftar.length ?? 0;
  const [versiRj, setVersiRj] = useState(0);

  function muatUlangRj() {
    void muat();
    setVersiRj((v) => v + 1);
  }

  const today = new Date().toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <>
      <div className="flex flex-col gap-5 p-6">
        {/* ── Header ── */}
        <div>
          <h1 className="text-base font-bold text-slate-900">Beranda Registrasi</h1>
          <p className="mt-0.5 text-xs text-slate-400">{today}</p>
        </div>

        {/* ── Aksi Cepat ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <QuickActions onDaftarBaru={() => setModalOpen(true)} />
        </motion.div>

        {/* ── Worklist Admisi (tab IGD & RI / RJ) ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
          className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <TabBar active={tab} belumSelesai={jumlah > 0 ? `${jumlah}${belumSelesai?.lebih ? "+" : ""}` : null} onChange={setTab} />
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {tab === "ranap" ? <AdmisiRanapBoard /> : (
                <div className="flex flex-col gap-4">
                  {!belumSelesai && galat && (
                    <GalatSederhana judul="Kunjungan hari sebelumnya belum termuat" pesan={galat} onUlang={() => void muat()} />
                  )}
                  {belumSelesai && jumlah > 0 && <BelumSelesaiLoket data={belumSelesai} onBerubah={muatUlangRj} />}
                  <AdmisiRjBoard key={versiRj} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      <PasienBaruModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
