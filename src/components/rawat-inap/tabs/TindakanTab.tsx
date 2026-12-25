"use client";

import type { RawatInapPatientDetail } from "@/lib/data";
import SharedTindakanTab from "@/components/shared/medical-records/TindakanTab";

export default function TindakanTab({ patient }: { patient: RawatInapPatientDetail }) {
  return (
    <SharedTindakanTab
      patient={{ kunjunganId: patient.id }}
      unitLabel="Rawat Inap"
    />
  );
}
