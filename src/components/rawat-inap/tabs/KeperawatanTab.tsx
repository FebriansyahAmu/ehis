"use client";

import type { RawatInapPatientDetail } from "@/lib/data";
import SharedKeperawatanTab from "@/components/shared/medical-records/keperawatan/KeperawatanTab";

export default function KeperawatanTab({ patient }: { patient: RawatInapPatientDetail }) {
  return <SharedKeperawatanTab kunjunganId={patient.id ?? ""} initialEntries={patient.asuhanKeperawatan} />;
}
