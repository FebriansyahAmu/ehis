"use client";

import type { RJPatientDetail } from "@/lib/data";
import SharedTindakanTab from "@/components/shared/medical-records/TindakanTab";

export default function TindakanTab({ patient }: { patient: RJPatientDetail }) {
  return (
    <SharedTindakanTab
      patient={{ kunjunganId: patient.id }}
      unitLabel="Rawat Jalan"
    />
  );
}
