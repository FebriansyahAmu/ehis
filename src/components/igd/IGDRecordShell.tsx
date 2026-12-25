"use client";

// Shell rekam medis IGD — pemilik siklus "Selesaikan Kunjungan" yang dibagikan header (tombol)
// + tab (overlay kunci) + tab Pasien Pulang (form & data kepulangan tercatat).
//   Selesaikan  → dialog mini-form ATAU tab Pasien Pulang (disposisi baru + kunci).
//   Batal Selesai → pilih tujuan: koreksi rekam medis | ubah data kepulangan.
//   Selesaikan Kembali (sesudah koreksi) → kunci ulang dengan data kepulangan lama, tanpa isi ulang.
// Logika bersama RI ada di useSelesaiKunjungan.

import { useState } from "react";
import { CheckCircle2, RotateCcw, Lock, PencilLine } from "lucide-react";
import type { IGDPatientDetail } from "@/lib/data";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import PatientHeader from "./PatientHeader";
import IGDRecordTabs from "./IGDRecordTabs";
import SelesaikanDialog from "./selesai/SelesaikanDialog";
import BatalSelesaiDialog from "./selesai/BatalSelesaiDialog";
import KunciUlangDialog from "./selesai/KunciUlangDialog";
import { useSelesaiKunjungan } from "./selesai/useSelesaiKunjungan";

export default function IGDRecordShell({
  patient,
  initialKunjungan,
}: {
  patient: IGDPatientDetail;
  /** Dari resolver (sudah fetch) → hindari fetch ganda. Absen + UUID → self-fetch. */
  initialKunjungan?: KunjunganDTO;
}) {
  const sk = useSelesaiKunjungan({ kunjunganId: patient.id, initialKunjungan });
  const { life } = sk;
  const [dialog, setDialog] = useState<"selesai" | "kunci-ulang" | "batal" | null>(null);
  const [bukaPulang, setBukaPulang] = useState(0);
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
    <div className="flex h-full flex-col">
      <PatientHeader patient={patient} headerAction={headerAction} selesaiAt={life.selesaiAt} />
      <PemilikDraf value={sebutPasien(patient)}>
        <IGDRecordTabs
          patient={patient}
          locked={life.locked}
          onComplete={sk.complete}
          selesai={sk.selesai}
          bukaPulang={bukaPulang}
        />
      </PemilikDraf>

      {dialog === "selesai" && (
        <SelesaikanDialog
          patientName={patient.name}
          kunjunganId={patient.id}
          sebelumnya={sk.disposisi}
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
          onGantiData={() => setBukaPulang((n) => n + 1)}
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
    </div>
  );
}
