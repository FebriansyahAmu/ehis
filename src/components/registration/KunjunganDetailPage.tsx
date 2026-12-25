import { useEffect } from "react";
import type { PatientMaster, KunjunganRecord } from "@/lib/data";
import { buangDrafSubjek } from "@/lib/draf/simpananDraf";
import { KunjunganDetailHeader } from "./kunjungan/KunjunganDetailHeader";
import KunjunganTabs from "./kunjungan/KunjunganTabs";
import { useTabPasien } from "./patient/useTabPasien";

interface Props {
  patient: PatientMaster;
  kunjungan: KunjunganRecord;
  onBerubah: () => void;
}

export default function KunjunganDetailPage({ patient, kunjungan, onBerubah }: Props) {
  useTabPasien(patient);
  const { id, status } = kunjungan;
  useEffect(() => {
    if (status === "Dibatalkan") buangDrafSubjek(id);
  }, [id, status]);

  const icdCodes = kunjungan.kodeICD?.split(",").map(c => c.trim()).filter(Boolean) ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-slate-50">
      <KunjunganDetailHeader patient={patient} kunjungan={kunjungan} />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <KunjunganTabs kunjungan={kunjungan} icdCodes={icdCodes} patient={patient} onDibatalkan={onBerubah} />
      </div>
    </div>
  );
}
