"use client";

import { useState } from "react";
import { useSession } from "@/contexts/SessionContext";
import { tampakkan } from "@/components/shared/rekam-medis/tampakkan";
import IdentitasVerifikasiBanner, { type VerifikasiInfo } from "@/components/shared/medical-records/IdentitasVerifikasiBanner";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText, HeartPulse, Tag, HeartHandshake, ScanLine,
  Pill, FlaskConical, Radiation, ClipboardList, LogOut,
  MessageSquare, Droplets, DoorOpen, Stethoscope, ArrowRightLeft,
  ListChecks, ShieldCheck, Repeat, Target, Salad, ClipboardCheck, BookOpen, Package, Gauge, Zap, Lock, BedDouble, Wind, Send, Syringe, HandHeart, type LucideIcon,
} from "lucide-react";
import type { RawatInapPatientDetail } from "@/lib/data";
import type { DisposisiCompleteFn } from "@/components/igd/IGDRecordTabs";
import type { SelesaiInfo } from "@/components/igd/selesai/selesaiShared";
import { cn } from "@/lib/utils";

import AsesmenAwalTab   from "./tabs/AsesmenAwalTab";
import CPPTTab          from "./tabs/CPPTTab";
import TTVTab           from "./tabs/TTVTab";
import DiagnosaTab      from "./tabs/DiagnosaTab";
import KeperawatanTab   from "./tabs/KeperawatanTab";
import PemeriksaanTab   from "./tabs/PemeriksaanTab";
import TindakanTab      from "./tabs/TindakanTab";
import PenilaianTab     from "@/components/shared/penilaian/PenilaianTab";
import { CairanTab } from "@/components/shared/medical-records/cairan/CairanTab";
import { DRAF_CAIRAN } from "@/components/shared/medical-records/cairan/isianCairan";
import { contohCairan } from "./tabs/contohCairan";
import ResepTab         from "@/components/shared/medical-records/ResepTab";
import BmhpOrderTab     from "@/components/shared/medical-records/orderBmhp/BmhpOrderTab";
import OrderLabTab      from "./tabs/OrderLabTab";
import OrderRadTab      from "./tabs/OrderRadTab";
import KonsultasiTab    from "@/components/shared/medical-records/KonsultasiTab";
import DischargePlanTab  from "./tabs/DischargePlanTab";
import PasienPulangTab  from "./tabs/PasienPulangTab";
import HandoverTab          from "./tabs/HandoverTab";
import DaftarOrderTab       from "./tabs/DaftarOrderTab";
import InformedConsentTab   from "./tabs/InformedConsentTab";
import RekonsiliasTab       from "./tabs/RekonsiliasTab";
import CarePlanTab          from "./tabs/CarePlanTab";
import GiziNutrisiTab      from "./tabs/GiziNutrisiTab";
import MARTab              from "@/components/shared/medical-records/MARTab";
import KonselingTab        from "@/components/shared/medical-records/KonselingTab";
import MutasiTab           from "@/components/shared/medical-records/mutasi/MutasiTab";
import VentilatorTab       from "@/components/shared/medical-records/ventilator/VentilatorTab";
import TerapiTab           from "@/components/shared/medical-records/terapi/TerapiTab";
import RujukanKeluarTab    from "@/components/shared/medical-records/rujukanKeluar/RujukanKeluarTab";
import { KeluarIntensifTab } from "@/components/intensif/keluar/KeluarIntensifTab";
import type { TabTujuan } from "@/components/intensif/keluar/tabTujuan";
import { KriteriaIntensifTab } from "@/components/intensif/kriteria/KriteriaIntensifTab";
import { DIGANTI_LEMBAR_PANTAU, TAB_INTENSIF, TAB_UTAMA_INTENSIF, useTabIntensif } from "@/components/intensif/tabIntensif";
import { LembarPantauTab } from "@/components/shared/medical-records/pantau/LembarPantauTab";
import { BatasTerapiTab } from "@/components/shared/medical-records/batasTerapi/BatasTerapiTab";
import { DRAF_BATAS_TERAPI } from "@/components/shared/medical-records/batasTerapi/isianBatas";
import { DRAF_PERTEMUAN } from "@/components/shared/medical-records/batasTerapi/isianPertemuan";
import { useBukaTabDiminta, type PermintaanTab } from "@/components/shared/rekam-medis/permintaanTab";
import { useMenuDiminta } from "@/components/shared/rekam-medis/useMenuDiminta";
import { PerluKonfirmasiDokter } from "@/components/intensif/kriteria/PerluKonfirmasi";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { InstruksiSesudahPulang } from "@/components/shared/resep/berjalan/InstruksiSesudahPulang";
import { TandaDrafTab } from "@/components/shared/draf/TandaDrafTab";
import { DRAF_IC } from "@/components/shared/informed-consent/icForm";
import { DRAF_CPPT } from "@/components/shared/medical-records/cppt/drafCppt";
import { DRAF_VITAL } from "@/components/shared/medical-records/ttv/isianVital";
import { DRAF_KEMBALI } from "@/components/farmasi/pengembalian/isianKembali";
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
  { id: "asesmen-awal", label: "Asesmen Awal",         icon: Stethoscope,    done: true  },
  { id: "care-plan",   label: "Rencana Asuhan",       icon: Target,         done: true  },
  { id: "cppt",        label: "CPPT / SOAP",          icon: FileText,       done: true, draf: [DRAF_CPPT] },
  { id: "ttv",          label: "TTV",                  icon: HeartPulse,     done: true, draf: [DRAF_VITAL] },
  { id: "diagnosa",     label: "Diagnosa",             icon: Tag,            done: true  },
  { id: "keperawatan",  label: "Asuhan Keperawatan",   icon: HeartHandshake, done: true, draf: [DRAF_IMPLEMENTASI] },
  { id: "pemeriksaan",  label: "Pemeriksaan Fisik",    icon: ScanLine,       done: true, draf: [DRAF_FISIK] },
  { id: "tindakan",     label: "Tindakan",             icon: Zap,            done: true  },
  { id: "terapi",       label: "Terapi",               icon: Syringe,        done: true  },
  { id: "penilaian",    label: "Penilaian",            icon: Gauge,          done: true  },
  { id: "intake-output",label: "Intake / Output",      icon: Droplets,       done: true, draf: [DRAF_CAIRAN] },
  { id: "gizi-nutrisi", label: "Gizi & Nutrisi",       icon: Salad,          done: true  },
  { id: "ventilator",   label: "Ventilator",           icon: Wind,           done: true },
  { id: "handover",          label: "Serah Terima Shift",  icon: ArrowRightLeft, done: true },
  { id: "informed-consent",  label: "Informed Consent",    icon: ShieldCheck,    done: true, draf: [DRAF_IC] },
  { id: "batas-terapi",      label: "Batas Terapi",        icon: HandHeart,      done: true, draf: [DRAF_BATAS_TERAPI, DRAF_PERTEMUAN] },
  { id: "rekonsiliasi",      label: "Rekonsiliasi Obat",   icon: Repeat,         done: true },
];

const LAYANAN: TabDef[] = [
  { id: "daftar-order", label: "Daftar Order",          icon: ListChecks,     done: true  },
  { id: "resep",        label: "Resep & Obat",         icon: Pill,           done: true, draf: [DRAF_RESEP] },
  { id: "order-bmhp",   label: "Order BMHP",           icon: Package,        done: true, draf: [DRAF_ORDER_BMHP] },
  { id: "mar",          label: "MAR",                  icon: ClipboardCheck, done: true  },
  { id: "order-lab",    label: "Order Lab",            icon: FlaskConical,   done: true, draf: [DRAF_ORDER_LAB] },
  { id: "order-rad",    label: "Order Radiologi",      icon: Radiation,      done: true, draf: [DRAF_ORDER_RAD] },
  { id: "konsultasi",   label: "Konsultasi",           icon: MessageSquare,  done: true  },
  { id: "mutasi",       label: "Mutasi",               icon: BedDouble,      done: true  },
  { id: "rujukan-keluar", label: "Rujukan Keluar",     icon: Send,           done: true, draf: [DRAF_RUJUKAN_KELUAR] },
  { id: "discharge",    label: "Discharge Planning",   icon: LogOut,         done: true  },
  { id: "pasien-pulang",label: "Pasien Pulang",        icon: DoorOpen,       done: true, draf: [DRAF_KEMBALI] },
  { id: "konseling",    label: "Konseling Obat",       icon: BookOpen,       done: true  },
];

const KHUSUS_INTENSIF: TabDef[] = TAB_INTENSIF.map((tab) => ({ ...tab, done: true }));

const ALL_TABS = [...REKAM_MEDIS, ...LAYANAN, ...KHUSUS_INTENSIF];
const DIISI_SESUDAH_SELESAI = ["rujukan-keluar", "pasien-pulang"];
const TETAP_TERBUKA = new Set<string>([...DIISI_SESUDAH_SELESAI, "batas-terapi", TAB_UTAMA_INTENSIF]);
const DRAF_IKUT_TERKUNCI = ALL_TABS.filter((t) => !DIISI_SESUDAH_SELESAI.includes(t.id)).flatMap((t) => t.draf ?? []);
type TabId = typeof ALL_TABS[number]["id"];

interface KelompokTab {
  judul: string;
  tab: readonly TabDef[];
}

const KELOMPOK_BANGSAL: readonly KelompokTab[] = [
  { judul: "Rekam Medis", tab: REKAM_MEDIS },
  { judul: "Layanan", tab: LAYANAN },
];

const UTAMA_INTENSIF: readonly TabId[] = [TAB_UTAMA_INTENSIF, "batas-terapi", "kriteria-intensif", "keluar-intensif", "cppt", "mar", "resep", "terapi", "ventilator", "intake-output"];

const KELOMPOK_INTENSIF: readonly KelompokTab[] = [
  { judul: "Perawatan Intensif", tab: UTAMA_INTENSIF.flatMap((id) => ALL_TABS.find((t) => t.id === id) ?? []) },
  ...KELOMPOK_BANGSAL.map(({ judul, tab }) => ({ judul, tab: tab.filter(({ id }) => id !== DIGANTI_LEMBAR_PANTAU && !UTAMA_INTENSIF.includes(id)) })),
];

const KELOMPOK_SUSULAN: readonly KelompokTab[] = [
  { judul: "Perawatan Intensif", tab: KHUSUS_INTENSIF.filter(({ id }) => id === TAB_UTAMA_INTENSIF) },
  ...KELOMPOK_BANGSAL,
];

const TAB_KELUAR: Partial<Record<TabTujuan, TabId>> = { rujukan: "rujukan-keluar", pulang: "pasien-pulang" };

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
      aria-current={active ? "page" : undefined}
    >
      <Icon size={14} className={cn("shrink-0", active ? "text-white/90" : "text-slate-400")} aria-hidden />
      <span className="truncate">{tab.label}</span>
      <TandaDrafTab draf={tab.draf} subjek={subjek} />
      {!tab.done && (
        <span className="ml-auto rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-600 ring-1 ring-amber-200">
          Soon
        </span>
      )}
      {active && tab.done && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-white/60" />}
    </button>
  );
}

// ── Main ─────────────────────────────────────────────────

export default function RIRecordTabs({
  patient,
  intensif,
  pernahIntensif = false,
  locked = false,
  onComplete,
  selesai,
  tabDiminta = null,
}: {
  patient: RawatInapPatientDetail;
  intensif: boolean;
  pernahIntensif?: boolean;
  /** Rekam medis terkunci (kunjungan Selesai) → blur + non-interaktif, KECUALI tab Pasien Pulang. */
  locked?: boolean;
  /** Selesaikan kunjungan dari tab Pasien Pulang. Absen → mode demo (sukses lokal). */
  onComplete?: DisposisiCompleteFn;
  /** Data kepulangan tercatat + status kunci (shell) → tab Pasien Pulang. */
  selesai?: SelesaiInfo;
  tabDiminta?: PermintaanTab | null;
}) {
  // Default = Asesmen Awal: pintu masuk dokumentasi RI (SNARS AP 1, wajib 24 jam pertama).
  const tabAwal: TabId = intensif ? TAB_UTAMA_INTENSIF : "asesmen-awal";
  const [diingat, setActive] = useNilaiIngat<TabId>(INGATAN_TAB, patient.id, tabAwal, useMenuDiminta(ALL_TABS));
  useBukaTabDiminta(tabDiminta, setActive);
  const tabIntensif = useTabIntensif(intensif, patient.id, pernahIntensif);
  const kelompok = intensif ? KELOMPOK_INTENSIF : tabIntensif.length > 0 ? KELOMPOK_SUSULAN : KELOMPOK_BANGSAL;
  const active = kelompok.some(({ tab }) => tab.some((t) => t.id === diingat)) ? diingat : tabAwal;
  const { session, can } = useSession();
  const dokterIntensif = !!session?.pegawaiId && can("clinical.intensif", "update");
  // Tab Pasien Pulang & Rujukan Keluar DIKECUALIKAN dari kunci: cetak resume/surat, rujukan + dokumen
  // administrasi kepulangan dikerjakan pasca-Selesai (BE: allowWhenLocked). Pola sama IGDRecordTabs.
  const lockHere = locked && !TETAP_TERBUKA.has(active);
  const [dibuang, setDibuang] = useState(0);

  // ── Identitas verifikasi ──────────────────────────────────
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
          defaultPerawat={session?.namaTampil}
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
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden md:flex-row">

      {/* ── Mobile: horizontal scroll tabs ── */}
      <nav
        className="flex shrink-0 overflow-x-auto border-b border-slate-200 bg-white px-2 md:hidden"
        aria-label="Navigasi rekam medis rawat inap"
      >
        {kelompok.flatMap((k) => k.tab).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              ref={active === tab.id ? tampakkan : undefined}
              onClick={() => setActive(tab.id)}
              className={cn(
                "my-1.5 flex shrink-0 flex-col items-center gap-1 rounded-lg px-3 py-2 text-[10px] font-semibold transition-all duration-150",
                active === tab.id
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-400 hover:bg-sky-50 hover:text-sky-600",
              )}
            >
              <Icon size={13} aria-hidden />
              {tab.label}
              <TandaDrafTab draf={tab.draf} subjek={patient.id} />
            </button>
          );
        })}
      </nav>

      {/* ── Desktop: vertical left nav ── */}
      <nav
        className="hidden w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white py-3 md:flex md:flex-col"
        aria-label="Navigasi rekam medis rawat inap"
      >
        {/* Header */}
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-indigo-600 px-3 py-2.5 shadow-sm">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <ClipboardList size={13} className="text-white" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-indigo-200">{intensif ? "Perawatan Intensif" : "Rawat Inap"}</p>
              <p className="text-xs font-bold leading-none text-white">Rekam Medis</p>
            </div>
          </div>
        </div>

        {kelompok.map(({ judul, tab: isi }) => (
          <div key={judul} role="group" aria-label={judul} className="mb-2">
            <p className="mb-1 px-4 text-[10px] font-semibold text-slate-500">{judul}</p>
            {isi.map((tab) => (
              <NavItem key={tab.id} tab={tab} subjek={patient.id} active={active === tab.id} onClick={() => setActive(tab.id)} />
            ))}
          </div>
        ))}
      </nav>

      {/* ── Tab content ── */}
      {/* `relative` = containing block utk elemen absolute di dalam tab (input `sr-only` dsb.) — cegah
          shell ikut tergulir (pola sama dgn ModuleLayout / IGDRecordTabs). */}
      <main className="relative flex-1 overflow-y-auto bg-slate-50 p-4 md:p-5">
        {lockHere && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 shadow-xs">
            <Lock size={15} className="shrink-0 text-slate-500" />
            <p className="text-xs font-semibold text-slate-700">
              Kunjungan telah diselesaikan — rekam medis terkunci (hanya-baca).
            </p>
            <span className="ml-auto text-[11px] text-slate-400">Dokumen kepulangan tetap di tab Pasien Pulang.</span>
          </div>
        )}
        {locked && active === "pasien-pulang" && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 shadow-xs">
            <Lock size={15} className="shrink-0 text-emerald-600" />
            <p className="text-xs font-semibold text-emerald-800">
              Rekam medis terkunci — tab Pasien Pulang tetap aktif untuk dokumen kepulangan
              (resume, surat kontrol, kembalian obat, cetak).
            </p>
          </div>
        )}
        {locked && <InstruksiSesudahPulang kunjunganId={patient.id} />}
        {dokterIntensif && (locked || !intensif) && <PerluKonfirmasiDokter kunjunganId={patient.id} />}
        {locked && (
          <DrafTerkunci draf={DRAF_IKUT_TERKUNCI} subjek={patient.id} onDibuang={() => setDibuang((n) => n + 1)} className="mb-4" />
        )}
        <div
          inert={lockHere}
          className={cn(lockHere && "opacity-50 blur-[1.5px]")}
        >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={lockHere ? `${active}-${dibuang}` : active}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
          >
            {active === "asesmen-awal" && <AsesmenAwalTab  patient={patient} />}
            {active === "care-plan"   && <CarePlanTab    patient={patient} />}
            {active === "cppt"        && <CPPTTab        patient={patient} />}
            {active === "ttv"         && <TTVTab         patient={patient} />}
            {active === "diagnosa"    && <DiagnosaTab    patient={patient} />}
            {active === "keperawatan" && <KeperawatanTab patient={patient} />}
            {active === "pemeriksaan"   && <PemeriksaanTab   patient={patient} />}
            {active === "tindakan"      && withIdentitas(<TindakanTab patient={patient} />)}
            {active === "penilaian"     && <PenilaianTab     kunjunganId={patient.id} modul="RI" />}
            {active === "intake-output" && <CairanTab kunjunganId={patient.id} contoh={contohCairan(patient)} />}
            {active === "gizi-nutrisi"  && <GiziNutrisiTab   patient={patient} />}
            {active === "ventilator"    && <VentilatorTab    kunjunganId={patient.id} unitLabel="Rawat Inap" />}
            {active === TAB_UTAMA_INTENSIF && (
              <LembarPantauTab
                kunjunganId={patient.id}
                pasien={{ nama: patient.name, noRM: patient.noRM, tanggalLahir: patient.tanggalLahir, gender: patient.gender, dpjp: patient.dpjp }}
                terkunci={locked}
                onBukaVentilator={() => setActive("ventilator")}
                onBukaCppt={() => setActive("cppt")}
              />
            )}
            {active === "kriteria-intensif" && <KriteriaIntensifTab kunjunganId={patient.id} />}
            {active === "keluar-intensif" && <KeluarIntensifTab kunjunganId={patient.id} onBukaTab={(tab) => setActive(TAB_KELUAR[tab] ?? tab)} />}
            {active === "terapi"        && <TerapiTab        kunjunganId={patient.id} unitLabel="Rawat Inap" />}
            {active === "handover"         && <HandoverTab         patient={patient} />}
            {active === "informed-consent" && <InformedConsentTab   patient={patient} />}
            {active === "batas-terapi" && <BatasTerapiTab kunjunganId={patient.id} pasien={{ nama: patient.name, noRM: patient.noRM, tanggalLahir: patient.tanggalLahir, gender: patient.gender }} />}
            {active === "rekonsiliasi"     && <RekonsiliasTab       patient={patient} />}
            {active === "daftar-order"  && <DaftarOrderTab    patient={patient} />}
            {active === "mar"           && <MARTab            patient={patient} />}
            {active === "resep"         && withIdentitas(<ResepTab patient={{
              noRM:          patient.noRM,
              name:          patient.name,
              kunjunganId:   patient.id,
              dpjp:          patient.dpjp,
              unitLabel:     "Rawat Inap",
              gender:        patient.gender,
              riwayatAlergi: patient.riwayatAlergi,
              resepRI:       patient.resepRI ? { items: patient.resepRI.items } : undefined,
              perawatJaga:   patient.ttvHistory?.[0]?.perawat,
            }} />)}
            {active === "order-bmhp"    && withIdentitas(<BmhpOrderTab patient={{
              id:           patient.id,
              noRM:         patient.noRM,
              name:         patient.name,
              dpjp:         patient.dpjp,
              gender:       patient.gender,
              age:          patient.age,
              unitLabel:    "Rawat Inap",
              tglKunjungan: patient.tglMasuk,
            }} />)}
            {active === "order-lab"     && withIdentitas(<OrderLabTab    patient={patient} />)}
            {active === "order-rad"     && withIdentitas(<OrderRadTab    patient={patient} />)}
            {active === "konsultasi"    && <KonsultasiTab     noRM={patient.noRM} dokterPeminta={patient.dpjp} kunjunganId={patient.id} />}
            {active === "mutasi"        && <MutasiTab         kunjunganId={patient.id} unitLabel="Rawat Inap" onBukaKeluar={intensif ? () => setActive("keluar-intensif") : undefined} />}
            {active === "rujukan-keluar" && <RujukanKeluarTab patient={{ ...patient, dokter: patient.dpjp }} unit="RI" />}
            {active === "discharge"     && <DischargePlanTab  patient={patient} onBukaTab={setActive} />}
            {active === "pasien-pulang" && withIdentitas(<PasienPulangTab patient={patient} onComplete={onComplete} selesai={selesai} />)}
            {active === "konseling"     && <KonselingTab patient={patient} />}
          </motion.div>
        </AnimatePresence>
        </div>
      </main>

    </div>
  );
}
