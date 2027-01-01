"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import IdentitasVerifikasiBanner, { type VerifikasiInfo } from "@/components/shared/medical-records/IdentitasVerifikasiBanner";
import {
  Stethoscope, HeartPulse, FileText, Tag, ScanLine,
  MessageSquare, ShieldCheck, ListChecks, Pill,
  FlaskConical, Radiation, ScrollText, Navigation, Lock, Package, Repeat, Zap, Send, HeartHandshake, Syringe,
  type LucideIcon,
} from "lucide-react";
import type { RJPatientDetail } from "@/lib/data";
import { cn } from "@/lib/utils";

import AsesmenAwalRJTab from "./tabs/AsesmenAwalRJTab";
import TTVTab           from "./tabs/TTVTab";
import CPPTTab          from "@/components/shared/medical-records/CPPTTab";
import DiagnosaTab      from "@/components/shared/medical-records/DiagnosaTab";
import PemeriksaanRJTab from "./tabs/PemeriksaanRJTab";
import TindakanTab      from "./tabs/TindakanTab";
import RekonsiliasTab   from "./tabs/RekonsiliasTab";
import KonsultasiTab      from "@/components/shared/medical-records/KonsultasiTab";
import InformedConsentTab from "@/components/shared/medical-records/InformedConsentTab";
import DaftarOrderTab    from "@/components/shared/medical-records/DaftarOrderTab";
import ResepTab          from "@/components/shared/medical-records/ResepTab";
import BmhpOrderTab      from "@/components/shared/medical-records/orderBmhp/BmhpOrderTab";
import OrderLabTab       from "@/components/shared/medical-records/OrderLabTab";
import OrderRadTab       from "@/components/shared/medical-records/OrderRadTab";
import SuratDokumenTab  from "@/components/shared/medical-records/SuratDokumenTab";
import DisposisiRJTab  from "./tabs/DisposisiRJTab";
import RujukanKeluarTab from "@/components/shared/medical-records/rujukanKeluar/RujukanKeluarTab";
import KeperawatanTab   from "@/components/shared/medical-records/keperawatan/KeperawatanTab";
import TerapiTab        from "@/components/shared/medical-records/terapi/TerapiTab";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { TandaDrafTab } from "@/components/shared/draf/TandaDrafTab";
import { tampakkan } from "@/components/shared/rekam-medis/tampakkan";
import { DRAF_IC } from "@/components/shared/informed-consent/icForm";
import { DRAF_CPPT } from "@/components/shared/medical-records/cppt/drafCppt";
import { DRAF_VITAL } from "@/components/shared/medical-records/ttv/isianVital";
import { DRAF_IMPLEMENTASI } from "@/components/shared/medical-records/keperawatan/implementasi/CatatImplementasi";
import { DRAF_FISIK } from "@/components/shared/medical-records/pemeriksaan/fisik/fisikForm";
import { DRAF_ORDER_BMHP } from "@/components/shared/medical-records/orderBmhp/isianOrderBmhp";
import { DRAF_ORDER_LAB } from "@/components/shared/medical-records/orderLab/isianOrderLab";
import { DRAF_ORDER_RAD } from "@/components/shared/medical-records/orderRad/isianOrderRad";
import { DRAF_RUJUKAN_KELUAR } from "@/components/shared/medical-records/rujukanKeluar/rujukanKeluarShared";
import { DRAF_RESEP } from "@/components/shared/resep/isianResep";
import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { makeIngatan } from "@/lib/ingatan/ingatan";

// ── Tab definitions ───────────────────────────────────────

interface TabDef { id: string; label: string; icon: LucideIcon; done: boolean; draf?: readonly AcuanDraf[] }

const REKAM_MEDIS: TabDef[] = [
  { id: "asesmen-awal",     label: "Asesmen Awal",      icon: Stethoscope,   done: true  },
  { id: "ttv",              label: "TTV",               icon: HeartPulse,    done: true, draf: [DRAF_VITAL] },
  { id: "cppt",             label: "CPPT / SOAP",       icon: FileText,      done: true, draf: [DRAF_CPPT] },
  { id: "diagnosa",         label: "Diagnosa",          icon: Tag,           done: true  },
  { id: "pemeriksaan",      label: "Pemeriksaan Fisik", icon: ScanLine,      done: true, draf: [DRAF_FISIK] },
  { id: "tindakan",         label: "Tindakan",          icon: Zap,           done: true  },
  { id: "terapi",           label: "Terapi",            icon: Syringe,       done: true  },
  { id: "keperawatan",      label: "Asuhan Keperawatan", icon: HeartHandshake, done: true, draf: [DRAF_IMPLEMENTASI] },
  { id: "konsultasi",       label: "Konsultasi",        icon: MessageSquare, done: true  },
  { id: "informed-consent", label: "Informed Consent",  icon: ShieldCheck,   done: true, draf: [DRAF_IC] },
];

const LAYANAN: TabDef[] = [
  { id: "rekonsiliasi", label: "Rekonsiliasi Obat", icon: Repeat,     done: true  },
  { id: "daftar-order", label: "Daftar Order",     icon: ListChecks,  done: true  },
  { id: "resep",        label: "Resep & Obat",     icon: Pill,        done: true, draf: [DRAF_RESEP] },
  { id: "order-bmhp",   label: "Order BMHP",       icon: Package,     done: true, draf: [DRAF_ORDER_BMHP] },
  { id: "order-lab",    label: "Order Lab",        icon: FlaskConical, done: true, draf: [DRAF_ORDER_LAB] },
  { id: "order-rad",    label: "Order Radiologi",  icon: Radiation,   done: true, draf: [DRAF_ORDER_RAD] },
  { id: "surat",        label: "Surat & Dokumen",  icon: ScrollText,  done: true  },
  { id: "rujukan-keluar", label: "Rujukan Keluar", icon: Send,        done: true, draf: [DRAF_RUJUKAN_KELUAR] },
  { id: "disposisi",    label: "Disposisi",        icon: Navigation,  done: true  },
];

const ALL_TABS = [...REKAM_MEDIS, ...LAYANAN];
const TETAP_TERBUKA = new Set<string>(["surat", "rujukan-keluar", "disposisi"]);
const DRAF_IKUT_TERKUNCI = ALL_TABS.filter((t) => !TETAP_TERBUKA.has(t.id)).flatMap((t) => t.draf ?? []);

/** Tab yang tetap aktif saat terkunci → [label, keperluan] untuk banner. */
const LOCK_EXEMPT_INFO: Record<string, [string, string]> = {
  surat:            ["Surat & Dokumen", "penerbitan & cetak surat pasca-selesai"],
  "rujukan-keluar": ["Rujukan Keluar", "penerbitan, cetak & pembatalan surat rujukan"],
  disposisi:        ["Disposisi", "admisi / SPRI & dokumen keluar"],
};
type TabId = typeof ALL_TABS[number]["id"];

const INGATAN_TAB = makeIngatan<TabId>({ maks: 8 });

// ── NavItem ───────────────────────────────────────────────

function NavItem({ tab, subjek, active, onClick }: { tab: TabDef; subjek: string; active: boolean; onClick: () => void }) {
  const Icon = tab.icon;
  return (
    <button
      ref={active ? tampakkan : undefined}
      onClick={onClick}
      className={cn(
        "mx-2 flex w-[calc(100%-16px)] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-all duration-150",
        active
          ? "bg-sky-600 text-white shadow-sm shadow-sky-200"
          : "text-slate-500 hover:bg-sky-50 hover:text-sky-700",
      )}
    >
      <Icon size={14} className="shrink-0" />
      <span className="truncate">{tab.label}</span>
      <TandaDrafTab draf={tab.draf} subjek={subjek} />
      {!tab.done && (
        <span className={cn(
          "ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold",
          active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-400",
        )}>
          baru
        </span>
      )}
    </button>
  );
}

// ── Group label ───────────────────────────────────────────

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-1 mt-4 px-4 text-[9px] font-bold uppercase tracking-widest text-slate-400 first:mt-2">
      {children}
    </p>
  );
}

// ── Main ──────────────────────────────────────────────────

export default function RJRecordTabs({ patient }: { patient: RJPatientDetail }) {
  const [active, setActive] = useNilaiIngat<TabId>(INGATAN_TAB, patient.id, "asesmen-awal");
  const locked = !!patient.lockedAt;
  // Tab Disposisi, Rujukan Keluar & Surat/Dokumen DIKECUALIKAN dari kunci: rujukan/admisi/SPRI + penerbitan/cetak
  // surat dikerjakan pasca-Selesai (BE: allowWhenLocked). Pola sama IGD/RI (kecuali Pasien Pulang).
  const lockExempt = TETAP_TERBUKA.has(active);
  const lockHere = locked && !lockExempt;
  const [dibuang, setDibuang] = useState(0);

  // ── Identitas verifikasi (untuk tab aksi: Resep, Order Lab, Order Rad) ──
  const [identitasVerified, setIdentitasVerified] = useState(false);
  const [verifikasiInfo,    setVerifikasiInfo]    = useState<VerifikasiInfo | null>(null);

  function handleVerifikasiIdentitas(perawat: string) {
    setIdentitasVerified(true);
    setVerifikasiInfo({
      perawat,
      waktu: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    });
  }

  function withIdentitas(content: React.ReactNode) {
    return (
      <div>
        <IdentitasVerifikasiBanner
          namaLengkap={patient.name}
          tanggalLahir={patient.tanggalLahir}
          noRM={patient.noRM}
          isVerified={identitasVerified}
          verifikasiInfo={verifikasiInfo ?? undefined}
          onVerify={handleVerifikasiIdentitas}
        />
        <motion.div
          animate={{
            opacity: identitasVerified ? 1 : 0.12,
            filter:  identitasVerified ? "blur(0px)" : "blur(3px)",
          }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          style={{ pointerEvents: identitasVerified ? "auto" : "none" }}
        >
          {content}
        </motion.div>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1">

      {/* ── Sidebar ── */}
      <nav
        className="flex w-52 shrink-0 flex-col overflow-y-auto border-r border-slate-100 bg-slate-50/60 pb-6"
        aria-label="Tab rekam medis"
      >
        <GroupLabel>Rekam Medis</GroupLabel>
        {REKAM_MEDIS.map(tab => (
          <NavItem key={tab.id} tab={tab} subjek={patient.id} active={active === tab.id} onClick={() => setActive(tab.id)} />
        ))}

        <GroupLabel>Layanan</GroupLabel>
        {LAYANAN.map(tab => (
          <NavItem key={tab.id} tab={tab} subjek={patient.id} active={active === tab.id} onClick={() => setActive(tab.id)} />
        ))}
      </nav>

      {/* ── Content ── */}
      {/* `relative`: tahan elemen absolute (input sr-only) di dalam area gulir — cegah shell ikut tergulir. */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
        {lockHere && (
          <div className="mx-4 mt-4 flex items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 shadow-xs md:mx-6">
            <Lock size={15} className="shrink-0 text-slate-500" />
            <p className="text-xs font-semibold text-slate-700">
              Kunjungan telah diselesaikan — rekam medis terkunci (hanya-baca).
            </p>
            <span className="ml-auto hidden text-[11px] text-slate-400 sm:block">Disposisi, Rujukan Keluar &amp; Surat/Dokumen tetap aktif.</span>
          </div>
        )}
        {locked && lockExempt && (
          <div className="mx-4 mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 shadow-xs md:mx-6">
            <Lock size={15} className="shrink-0 text-emerald-600" />
            <p className="text-xs font-semibold text-emerald-800">
              Rekam medis terkunci — tab {LOCK_EXEMPT_INFO[active]?.[0]} tetap aktif
              untuk {LOCK_EXEMPT_INFO[active]?.[1]}.
            </p>
          </div>
        )}
        {locked && (
          <DrafTerkunci
            draf={DRAF_IKUT_TERKUNCI}
            subjek={patient.id}
            onDibuang={() => setDibuang((n) => n + 1)}
            className="mx-4 mt-4 md:mx-6"
          />
        )}
        <div
          inert={lockHere}
          className={cn(lockHere && "opacity-50 blur-[1.5px]")}
        >
        <AnimatePresence mode="wait">
          <motion.div
            key={lockHere ? `${active}-${dibuang}` : active}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex-1 p-4 md:p-6"
          >
            {active === "asesmen-awal" && <AsesmenAwalRJTab patient={patient} />}
            {active === "ttv" && <TTVTab patient={patient} />}
            {active === "cppt" && (
              <CPPTTab initialEntries={patient.cppt} kunjunganId={patient.id} />
            )}
            {active === "diagnosa" && (
              <DiagnosaTab initialDiagnosa={patient.diagnosa} kunjunganId={patient.id} />
            )}
            {active === "pemeriksaan" && <PemeriksaanRJTab patient={patient} />}
            {active === "tindakan"    && withIdentitas(<TindakanTab patient={patient} />)}
            {active === "keperawatan" && <KeperawatanTab kunjunganId={patient.id} />}
            {active === "terapi"      && <TerapiTab kunjunganId={patient.id} unitLabel="Rawat Jalan" />}
            {active === "konsultasi"      && <KonsultasiTab noRM={patient.noRM} dokterPeminta={patient.dokter} kunjunganId={patient.id} />}
            {active === "informed-consent" && <InformedConsentTab patient={{ ...patient, dpjp: patient.dokter }} />}
            {active === "rekonsiliasi" && <RekonsiliasTab patient={patient} />}
            {active === "daftar-order" && <DaftarOrderTab patient={{ noRM: patient.noRM, name: patient.name, dpjp: patient.dokter, kunjunganId: patient.id }} />}
            {active === "resep"        && withIdentitas(<ResepTab
              patient={{ noRM: patient.noRM, name: patient.name, kunjunganId: patient.id, dpjp: patient.dokter, unitLabel: "Rawat Jalan", gender: patient.gender, riwayatAlergi: patient.riwayatAlergi }}
            />)}
            {active === "order-bmhp" && withIdentitas(<BmhpOrderTab patient={{
              id:           patient.id,
              noRM:         patient.noRM,
              name:         patient.name,
              dpjp:         patient.dokter,
              gender:       patient.gender,
              age:          patient.age,
              unitLabel:    patient.poli.replace(/_/g, " "),
              tglKunjungan: patient.tanggalKunjungan,
            }} />)}
            {active === "order-lab" && withIdentitas(<OrderLabTab patient={{
              kunjunganId:  patient.id,
              doctor:       patient.dokter,
              name:         patient.name,
              noRM:         patient.noRM,
              age:          patient.age,
              gender:       patient.gender,
              tglOrder:     patient.tanggalKunjungan,
              unitPengirim: patient.poli.replace(/_/g, " "),
            }} />)}
            {active === "order-rad" && withIdentitas(<OrderRadTab patient={{
              kunjunganId:  patient.id,
              doctor:       patient.dokter,
              name:         patient.name,
              noRM:         patient.noRM,
              age:          patient.age,
              gender:       patient.gender,
              tglOrder:     patient.tanggalKunjungan,
              unitPengirim: patient.poli.replace(/_/g, " "),
            }} />)}
            {active === "surat" && <SuratDokumenTab patient={{
              noRM:             patient.noRM,
              name:             patient.name,
              age:              patient.age,
              gender:           patient.gender,
              tanggalLahir:     patient.tanggalLahir,
              dokter:           patient.dokter,
              diagnosa:         patient.diagnosa.find(d => d.tipe === "Utama")?.namaDiagnosis,
              tanggalKunjungan: patient.tanggalKunjungan,
              kunjunganId:      patient.id,
              penjamin:         patient.penjamin,
              poli:             patient.poli.replace(/_/g, " "),
            }} />}
            {active === "rujukan-keluar" && <RujukanKeluarTab patient={patient} unit="RJ" />}
            {active === "disposisi" && <DisposisiRJTab patient={patient} onBukaRujukan={() => setActive("rujukan-keluar")} />}
          </motion.div>
        </AnimatePresence>
        </div>
      </div>

    </div>
  );
}
