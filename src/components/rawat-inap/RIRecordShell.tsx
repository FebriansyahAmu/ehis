"use client";

// Shell rekam medis Rawat Inap — pemilik siklus "Selesaikan Kunjungan" yang dibagikan header
// (tombol) + tab (overlay kunci) + tab Pasien Pulang (form & data kepulangan tercatat).
// Alur & dialog identik IGD (useSelesaiKunjungan): Batal Selesai memilih koreksi rekam medis
// (Selesaikan Kembali = kunci ulang tanpa isi ulang) atau ubah data kepulangan.
// RI selesai/kunci ulang → server mengirim tanggal pulang ke SEP (V-Claim updtglplg) → toast.

import { useState } from "react";
import { CheckCircle2, RotateCcw, Lock, PencilLine } from "lucide-react";
import type { RawatInapPatientDetail } from "@/lib/data";
import { toast } from "@/lib/ui/toastStore";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import { HALAMAN_AREA, type HalamanInap } from "@/lib/kunjungan/alamatRekam";
import RIPatientHeader from "./RIPatientHeader";
import RIRecordTabs from "./RIRecordTabs";
import { ChipResusitasi } from "@/components/shared/medical-records/batasTerapi/ChipResusitasi";
import { BingkaiRekamMedis } from "@/components/shared/rekam-medis/BingkaiRekamMedis";
import { usePermintaanTab } from "@/components/shared/rekam-medis/permintaanTab";
import type { KunjunganTerhubung } from "@/components/shared/rekam-medis/useRekamMedis";
import SelesaikanDialog from "@/components/igd/selesai/SelesaikanDialog";
import BatalSelesaiDialog from "@/components/igd/selesai/BatalSelesaiDialog";
import KunciUlangDialog from "@/components/igd/selesai/KunciUlangDialog";
import { useSelesaiKunjungan } from "@/components/igd/selesai/useSelesaiKunjungan";

function toastSepPulang(k: KunjunganDTO) {
  if (k.sepPulang?.status === "terkirim") {
    toast.success("Tanggal pulang terkirim ke SEP", k.sep?.noSep ? `SEP ${k.sep.noSep}` : undefined);
  } else if (k.sepPulang?.status === "gagal") {
    toast.warning("Tanggal pulang belum terkirim ke SEP", `${k.sepPulang.pesan ?? ""} — kirim ulang di sub-menu Surat Kontrol`);
  }
}

export default function RIRecordShell({
  patient,
  terhubung,
  area = "RawatInap",
}: {
  patient: RawatInapPatientDetail;
  terhubung?: KunjunganTerhubung;
  area?: HalamanInap;
}) {
  const sk = useSelesaiKunjungan({
    kunjunganId: patient.id,
    terhubung,
    pesanSelesai: "Rekam medis terkunci — tab Pasien Pulang tetap aktif",
    afterComplete: toastSepPulang,
  });
  const { life } = sk;
  const [dialog, setDialog] = useState<"selesai" | "kunci-ulang" | "batal" | null>(null);
  const { diminta, minta } = usePermintaanTab();
  const tutup = () => setDialog(null);

  // Aksi header: Batal Selesai (terkunci) · Selesaikan Kembali (dibuka untuk koreksi) ·
  // Selesaikan (dilayani) · badge Selesai.
  const headerAction = life.locked ? (
    <button
      type="button"
      onClick={() => setDialog("batal")}
      className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
    >
      <RotateCcw size={12} /> Batal Selesai
    </button>
  ) : sk.bisaKunciUlang ? (
    <div className="flex items-center gap-1.5">
      <span className="flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
        <PencilLine size={11} aria-hidden /> Dibuka untuk koreksi
      </span>
      <button
        type="button"
        onClick={() => setDialog("kunci-ulang")}
        className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700"
      >
        <CheckCircle2 size={12} /> Selesaikan Kembali
      </button>
    </div>
  ) : life.status === "InService" ? (
    <button
      type="button"
      onClick={() => setDialog("selesai")}
      className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700"
    >
      <CheckCircle2 size={12} /> Selesaikan Kunjungan
    </button>
  ) : life.status === "Completed" ? (
    <span className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">
      <Lock size={12} /> Selesai
    </span>
  ) : null;

  return (
    <BingkaiRekamMedis patient={patient} kunjunganId={patient.id}>
      <RIPatientHeader
        patient={patient}
        halaman={HALAMAN_AREA[area]}
        headerAction={headerAction}
        tanda={<ChipResusitasi kunjunganId={patient.id} onBuka={() => minta("batas-terapi")} />}
        selesaiAt={life.selesaiAt}
      />
      <RIRecordTabs patient={patient} intensif={area === "Intensif"} pernahIntensif={terhubung?.kunjungan.pernahIntensif} locked={life.locked} onComplete={sk.complete} selesai={sk.selesai} tabDiminta={diminta} />

      {dialog === "selesai" && (
        <SelesaikanDialog
          patientName={patient.name}
          kunjunganId={patient.id}
          sebelumnya={sk.disposisi}
          excludeJenis={["Rawat_Inap"]}
          diterimaAt={life.diterimaAt}
          onSubmit={sk.complete}
          onClose={tutup}
        />
      )}
      {dialog === "kunci-ulang" && (
        <KunciUlangDialog
          patientName={patient.name}
          kunjunganId={patient.id}
          disposisi={sk.disposisi}
          selesaiAt={life.selesaiAt}
          onSubmit={sk.relock}
          onClose={tutup}
        />
      )}
      {dialog === "batal" && (
        <BatalSelesaiDialog
          kunjunganId={sk.isPersisted ? patient.id : undefined}
          selesaiAt={life.selesaiAt}
          disposisi={sk.disposisi}
          onSubmit={sk.reopen}
          onClose={tutup}
        />
      )}
    </BingkaiRekamMedis>
  );
}
