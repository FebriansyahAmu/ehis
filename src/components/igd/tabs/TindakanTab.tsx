"use client";

import type { IGDPatientDetail } from "@/lib/data";
import SharedTindakanTab from "@/components/shared/medical-records/TindakanTab";

export default function TindakanTab({ patient }: { patient: IGDPatientDetail }) {
  return (
    <SharedTindakanTab
      patient={{ kunjunganId: patient.id, seed: patient.tindakan }}
      unitLabel="IGD"
    />
  );
}
