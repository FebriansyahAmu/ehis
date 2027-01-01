"use client";

import { BingkaiRekamMedis } from "@/components/shared/rekam-medis/BingkaiRekamMedis";
import type { RJPatientDetail } from "@/lib/data";
import RJPatientHeader from "./RJPatientHeader";
import RJRecordTabs from "./RJRecordTabs";

export default function RJRecordShell({ patient, onBerubah }: { patient: RJPatientDetail; onBerubah?: () => void }) {
  return (
    <BingkaiRekamMedis patient={patient} kunjunganId={patient.id}>
      <RJPatientHeader patient={patient} onCompleted={onBerubah} />
      <RJRecordTabs patient={patient} />
    </BingkaiRekamMedis>
  );
}
