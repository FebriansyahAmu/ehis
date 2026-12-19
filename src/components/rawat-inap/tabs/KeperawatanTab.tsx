"use client";

// Tab Asuhan Keperawatan RI — pembungkus tipis komponen bersama (Diagnosa & rencana ·
// Implementasi) + Bundle HAI khusus ICU/HCU.

import type { RawatInapPatientDetail } from "@/lib/data";
import SharedKeperawatanTab from "@/components/shared/medical-records/keperawatan/KeperawatanTab";
import BundleHAISection from "@/components/rawat-inap/ppiIsolasi/BundleHAISection";

export default function KeperawatanTab({ patient }: { patient: RawatInapPatientDetail }) {
  const kritis = patient.kelas === "ICU" || patient.kelas === "HCU";
  return (
    <SharedKeperawatanTab
      kunjunganId={patient.id ?? ""}
      initialEntries={patient.asuhanKeperawatan}
      extra={kritis ? <BundleHAISection noRM={patient.noRM} /> : undefined}
    />
  );
}
