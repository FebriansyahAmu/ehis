"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList, HeartPulse, Stethoscope, Tag, FileText, Zap,
  Pill, FlaskConical, Radiation, Send, Home,
  Repeat, HeartHandshake, ScanLine, ClipboardCheck, ScanEye, ListChecks, ShieldCheck,
  ArrowRightLeft, HandHeart, Lock, Package, BedDouble, Droplets, Wind, Syringe,
  type LucideIcon,
} from "lucide-react";
import type { IGDPatientDetail } from "@/lib/data";
import type { DisposisiInput } from "@/lib/schemas/disposisi/disposisi";
import type { SelesaiInfo } from "./selesai/selesaiShared";
import { cn } from "@/lib/utils";
import { useSession } from "@/contexts/SessionContext";
import { tampakkan } from "@/components/shared/rekam-medis/tampakkan";
import IdentitasVerifikasiBanner, { type VerifikasiInfo } from "@/components/shared/medical-records/IdentitasVerifikasiBanner";

import { BilahMenungguAdmisi } from "./BilahMenungguAdmisi";
import TriaseTab        from "./tabs/TriaseTab";
import TTVTab           from "./tabs/TTVTab";
import AsesmenMedisTab  from "./tabs/AsesmenMedisTab";
import DiagnosaTab      from "./tabs/DiagnosaTab";
import CPPTTab          from "./tabs/CPPTTab";
import TindakanTab      from "./tabs/TindakanTab";
import ResepPasienTab   from "./tabs/ResepPasienTab";
import BmhpOrderTab     from "@/components/shared/medical-records/orderBmhp/BmhpOrderTab";
import OrderLabTab      from "./tabs/OrderLabTab";
import OrderRadTab      from "./tabs/OrderRadTab";
import PasienPulangTab  from "./tabs/PasienPulangTab";
import RekonsiliasTab   from "./tabs/RekonsiliasTab";
import KeperawatanTab   from "./tabs/KeperawatanTab";
import PemeriksaanTab   from "./tabs/PemeriksaanTab";
import PenilaianTab      from "@/components/shared/penilaian/PenilaianTab";
import RujukanKeluarTab      from "@/components/shared/medical-records/rujukanKeluar/RujukanKeluarTab";
import PenandaanGambarTab   from "./tabs/PenandaanGambarTab";
import DaftarOrderTab        from "./tabs/DaftarOrderTab";
import InformedConsentTab   from "./tabs/InformedConsentTab";
import HandoverTab           from "./tabs/HandoverTab";
import MutasiTab             from "@/components/shared/medical-records/mutasi/MutasiTab";
import VentilatorTab         from "@/components/shared/medical-records/ventilator/VentilatorTab";
import TerapiTab             from "@/components/shared/medical-records/terapi/TerapiTab";
import { KeluarIntensifTab } from "@/components/intensif/keluar/KeluarIntensifTab";
import { KriteriaIntensifTab } from "@/components/intensif/kriteria/KriteriaIntensifTab";
import { DIGANTI_LEMBAR_PANTAU, TAB_INTENSIF, TAB_UTAMA_INTENSIF, useTabIntensif } from "@/components/intensif/tabIntensif";
import { LembarPantauTab } from "@/components/shared/medical-records/pantau/LembarPantauTab";
import { BatasTerapiTab } from "@/components/shared/medical-records/batasTerapi/BatasTerapiTab";
import { DRAF_BATAS_TERAPI } from "@/components/shared/medical-records/batasTerapi/isianBatas";
import { DRAF_PERTEMUAN } from "@/components/shared/medical-records/batasTerapi/isianPertemuan";
import { useBukaTabDiminta, type PermintaanTab } from "@/components/shared/rekam-medis/permintaanTab";
import { useMenuDiminta } from "@/components/shared/rekam-medis/useMenuDiminta";
import { DrafTerkunci } from "@/components/shared/draf/DrafTerkunci";
import { TandaDrafTab } from "@/components/shared/draf/TandaDrafTab";
import { DRAF_IC } from "@/components/shared/informed-consent/icForm";
import { DRAF_CPPT } from "@/components/shared/medical-records/cppt/drafCppt";
import { CairanTab } from "@/components/shared/medical-records/cairan/CairanTab";
import { DRAF_CAIRAN } from "@/components/shared/medical-records/cairan/isianCairan";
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

// ── Tab groups ────────────────────────────────────────────

interface TabDef { id: string; label: string; icon: LucideIcon; draf?: readonly AcuanDraf[] }

const REKAM_MEDIS: TabDef[] = [
  { id: "triase",        label: "Triase",          icon: ClipboardList  },
  { id: "ttv",           label: "TTV",             icon: HeartPulse,     draf: [DRAF_VITAL] },
  { id: "asesmen",       label: "Asesmen Awal",    icon: Stethoscope    },
  { id: "diagnosa",      label: "Diagnosa",        icon: Tag            },
  { id: "cppt",          label: "CPPT / SOAP",     icon: FileText,       draf: [DRAF_CPPT] },
  { id: "tindakan",        label: "Tindakan IGD",      icon: Zap        },
  { id: "terapi",          label: "Terapi",            icon: Syringe    },
  { id: "informed-consent", label: "Informed Consent", icon: ShieldCheck, draf: [DRAF_IC] },
  { id: "batas-terapi",  label: "Batas Terapi",    icon: HandHeart,      draf: [DRAF_BATAS_TERAPI, DRAF_PERTEMUAN] },
  { id: "rekonsiliasi",  label: "Rekonsiliasi",    icon: Repeat         },
  { id: "keperawatan",   label: "Keperawatan",     icon: HeartHandshake, draf: [DRAF_IMPLEMENTASI] },
  { id: "pemeriksaan",   label: "Pemeriksaan Fisik", icon: ScanLine,       draf: [DRAF_FISIK] },
  { id: "penilaian",     label: "Penilaian",       icon: ClipboardCheck  },
  { id: "penandaan",    label: "Penandaan Gambar", icon: ScanEye         },
  { id: "intake-output", label: "Intake / Output", icon: Droplets,       draf: [DRAF_CAIRAN] },
  { id: "ventilator",   label: "Ventilator",       icon: Wind            },
  { id: "handover",     label: "Serah Terima",     icon: ArrowRightLeft  },
];

const LAYANAN: TabDef[] = [
  { id: "daftar-order", label: "Daftar Order",    icon: ListChecks   },
  { id: "resep",        label: "Resep Pasien",    icon: Pill,         draf: [DRAF_RESEP] },
  { id: "order-bmhp",   label: "Order BMHP",      icon: Package,      draf: [DRAF_ORDER_BMHP] },
  { id: "order-lab",    label: "Order Lab",       icon: FlaskConical, draf: [DRAF_ORDER_LAB] },
  { id: "order-rad",    label: "Order Radiologi", icon: Radiation,    draf: [DRAF_ORDER_RAD] },
  { id: "mutasi",       label: "Mutasi",          icon: BedDouble    },
  { id: "rujukan",      label: "Rujukan Keluar",  icon: Send,        draf: [DRAF_RUJUKAN_KELUAR] },
  { id: "pulang",       label: "Pasien Pulang",   icon: Home         },
];

const TAB_IGD = [...REKAM_MEDIS, ...LAYANAN];
const ALL_TABS: readonly TabDef[] = [...TAB_INTENSIF, ...TAB_IGD];
const REKAM_INTENSIF = REKAM_MEDIS.filter(({ id }) => id !== DIGANTI_LEMBAR_PANTAU);
const DIISI_SESUDAH_SELESAI = ["rujukan", "pulang"];
const TETAP_TERBUKA = new Set<string>([...DIISI_SESUDAH_SELESAI, "batas-terapi", TAB_UTAMA_INTENSIF]);
const DRAF_IKUT_TERKUNCI = ALL_TABS.filter((t) => !DIISI_SESUDAH_SELESAI.includes(t.id)).flatMap((t) => t.draf ?? []);
type TabId = typeof ALL_TABS[number]["id"];

const INGATAN_TAB = makeIngatan<TabId>({ maks: 8 });

// ── Nav item ──────────────────────────────────────────────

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
      <Icon
        size={14}
        className={cn("shrink-0", active ? "text-white/90" : "text-slate-400")}
        aria-hidden="true"
      />
      <span className="truncate">{tab.label}</span>
      <TandaDrafTab draf={tab.draf} subjek={subjek} />
      {active && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-white/60" />}
    </button>
  );
}

// ── Main component ────────────────────────────────────────

export type DisposisiCompleteFn = (disposisi: DisposisiInput, waktuSelesai: string) => Promise<void> | void;

export default function IGDRecordTabs({
  patient,
  diRuangRawat = false,
  intensif = false,
  pernahIntensif = false,
  locked = false,
  menungguAdmisi = false,
  onComplete,
  selesai,
  tabDiminta = null,
}: {
  patient: IGDPatientDetail;
  diRuangRawat?: boolean;
  intensif?: boolean;
  pernahIntensif?: boolean;
  /** Rekam medis terkunci (kunjungan Selesai) → blur + non-interaktif. */
  locked?: boolean;
  menungguAdmisi?: boolean;
  /** Selesaikan dari tab Pasien Pulang. Absen → mode demo (sukses lokal). */
  onComplete?: DisposisiCompleteFn;
  /** Data kepulangan tercatat + status kunci (shell) → tab Pasien Pulang. */
  selesai?: SelesaiInfo;
  tabDiminta?: PermintaanTab | null;
}) {
  const tabIntensif = useTabIntensif(intensif, patient.id, pernahIntensif);
  const rekamMedis = intensif ? REKAM_INTENSIF : REKAM_MEDIS;
  const tampil: readonly TabDef[] = [...tabIntensif, ...rekamMedis, ...LAYANAN];
  const tabAwal: TabId = intensif ? TAB_UTAMA_INTENSIF : "triase";
  const [diingat, setActive] = useNilaiIngat<TabId>(INGATAN_TAB, patient.id, tabAwal, useMenuDiminta(tampil));
  const active = tampil.some((t) => t.id === diingat) ? diingat : tabAwal;
  useBukaTabDiminta(tabDiminta, setActive);
  const { session } = useSession();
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

      {/* ── Mobile: horizontal scrollable tab bar ── */}
      <nav
        className="flex shrink-0 overflow-x-auto border-b border-slate-200 bg-white px-2 md:hidden"
        aria-label="Navigasi rekam medis"
      >
        {tampil.map((tab) => {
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
              aria-current={active === tab.id ? "page" : undefined}
            >
              <Icon size={13} aria-hidden="true" />
              {tab.label}
              <TandaDrafTab draf={tab.draf} subjek={patient.id} />
            </button>
          );
        })}
      </nav>

      {/* ── Desktop: vertical left nav ── */}
      <nav
        className="hidden w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white py-3 md:flex md:flex-col md:gap-0"
        aria-label="Navigasi rekam medis"
      >
        {/* Branded header */}
        <div className="px-3 pb-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-indigo-600 px-3 py-2.5 shadow-sm">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <ClipboardList size={13} className="text-white" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest text-indigo-200">Formulir</p>
              <p className="text-xs font-bold leading-none text-white">Rekam Medis</p>
            </div>
          </div>
        </div>

        {tabIntensif.length > 0 && (
          <div role="group" aria-label="Perawatan Intensif" className="mb-2">
            <p className="mb-1 px-4 text-[10px] font-semibold text-slate-500">Perawatan Intensif</p>
            {tabIntensif.map((tab) => (
              <NavItem key={tab.id} tab={tab} subjek={patient.id} active={active === tab.id} onClick={() => setActive(tab.id)} />
            ))}
          </div>
        )}

        {/* Rekam Medis group */}
        <div className="mb-2">
          <p className="mb-1 px-4 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Rekam Medis
          </p>
          {rekamMedis.map((tab) => (
            <NavItem key={tab.id} tab={tab} subjek={patient.id} active={active === tab.id} onClick={() => setActive(tab.id)} />
          ))}
        </div>

        {/* Divider */}
        <div className="mx-3 mb-2 flex items-center gap-2">
          <div className="h-px flex-1 bg-slate-100" />
          <span className="text-[9px] font-bold uppercase tracking-widest text-slate-300">Layanan</span>
          <div className="h-px flex-1 bg-slate-100" />
        </div>

        {/* Layanan group */}
        <div>
          {LAYANAN.map((tab) => (
            <NavItem key={tab.id} tab={tab} subjek={patient.id} active={active === tab.id} onClick={() => setActive(tab.id)} />
          ))}
        </div>
      </nav>

      {/* ── Content with smooth fade transition ── */}
      {/* `relative` = containing block utk elemen absolute di dalam tab (mis. input `sr-only` radio/checkbox
          kustom). Tanpa ini mereka lolos dari area gulir, memperpanjang tinggi dokumen, dan seluruh shell
          ikut tergulir sampai latar body terlihat (pola sama dgn ModuleLayout). */}
      <main className="relative flex-1 overflow-y-auto bg-slate-50 p-4 md:p-5">
        {menungguAdmisi && <BilahMenungguAdmisi />}
        {lockHere && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 shadow-xs">
            <Lock size={15} className="shrink-0 text-slate-500" />
            <p className="text-xs font-semibold text-slate-700">
              Kunjungan telah diselesaikan — rekam medis terkunci (hanya-baca).
            </p>
            <span className="ml-auto text-[11px] text-slate-400">Gunakan “Batal Selesai” untuk mengubah.</span>
          </div>
        )}
        {locked && (
          <DrafTerkunci draf={DRAF_IKUT_TERKUNCI} subjek={patient.id} onDibuang={() => setDibuang((n) => n + 1)} className="mb-4" />
        )}
        {/* Tab Pasien Pulang menampilkan sendiri status kunci + data kepulangan tercatat. */}
        {/* Tab Pasien Pulang & Rujukan Keluar DIKECUALIKAN dari kunci: cetak resume/surat, rujukan + dokumen
            administrasi kepulangan justru dikerjakan pasca-Selesai (BE: allowWhenLocked). */}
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
            {active === "triase"       && <TriaseTab       patient={patient} />}
            {active === "ttv"          && <TTVTab          patient={patient} />}
            {active === "asesmen"      && <AsesmenMedisTab patient={patient} />}
            {active === "diagnosa"     && <DiagnosaTab     patient={patient} />}
            {active === "cppt"         && <CPPTTab         patient={patient} />}
            {active === "tindakan"         && withIdentitas(<TindakanTab   patient={patient} />)}
            {active === "informed-consent" && <InformedConsentTab   patient={patient} />}
            {active === "batas-terapi" && <BatasTerapiTab kunjunganId={patient.id} pasien={{ nama: patient.name, noRM: patient.noRM, tanggalLahir: patient.tanggalLahir, gender: patient.gender }} />}
            {active === "daftar-order"     && <DaftarOrderTab       patient={patient} />}
            {active === "resep"        && withIdentitas(<ResepPasienTab patient={patient} diRuangRawat={diRuangRawat} />)}
            {active === "order-bmhp"   && withIdentitas(<BmhpOrderTab patient={{
              id:           patient.id,
              noRM:         patient.noRM,
              name:         patient.name,
              dpjp:         patient.doctor,
              dpjpKontak:   (patient as { dpjpKontak?: string }).dpjpKontak,
              gender:       patient.gender,
              age:          patient.age,
              unitLabel:    "IGD",
              tglKunjungan: patient.tglKunjungan,
            }} />)}
            {active === "order-lab"    && withIdentitas(<OrderLabTab    patient={patient} />)}
            {active === "order-rad"    && withIdentitas(<OrderRadTab    patient={patient} />)}
            {active === "pulang"       && <PasienPulangTab patient={patient} onComplete={onComplete} selesai={selesai} />}
            {active === "rekonsiliasi" && <RekonsiliasTab  patient={patient} />}
            {active === "keperawatan"  && <KeperawatanTab  patient={patient} />}
            {active === "pemeriksaan"  && <PemeriksaanTab    patient={patient} />}
            {active === "penilaian"    && <PenilaianTab    kunjunganId={patient.id} modul="IGD" />}
            {active === "mutasi"       && <MutasiTab          kunjunganId={patient.id} unitLabel="IGD" onBukaKeluar={intensif ? () => setActive("keluar-intensif") : undefined} />}
            {active === TAB_UTAMA_INTENSIF && (
              <LembarPantauTab
                kunjunganId={patient.id}
                pasien={{ nama: patient.name, noRM: patient.noRM, tanggalLahir: patient.tanggalLahir, gender: patient.gender, dpjp: patient.doctor }}
                terkunci={locked}
                onBukaVentilator={() => setActive("ventilator")}
                onBukaCppt={() => setActive("cppt")}
              />
            )}
            {active === "kriteria-intensif" && <KriteriaIntensifTab kunjunganId={patient.id} />}
            {active === "keluar-intensif" && <KeluarIntensifTab kunjunganId={patient.id} onBukaTab={setActive} />}
            {active === "rujukan"      && <RujukanKeluarTab    patient={{ ...patient, dokter: patient.doctor }} unit="IGD" />}
            {active === "penandaan"   && <PenandaanGambarTab patient={patient} />}
            {active === "handover"    && <HandoverTab        patient={patient} />}
            {active === "intake-output" && <CairanTab         kunjunganId={patient.id} />}
            {active === "ventilator"  && <VentilatorTab      kunjunganId={patient.id} unitLabel="IGD" />}
            {active === "terapi"      && <TerapiTab          kunjunganId={patient.id} unitLabel="IGD" />}
          </motion.div>
        </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
