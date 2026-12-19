"use client";

// Tab Keperawatan IGD — pembungkus tipis komponen bersama (Diagnosa & rencana · Implementasi).

import type { IGDPatientDetail } from "@/lib/data";
import SharedKeperawatanTab from "@/components/shared/medical-records/keperawatan/KeperawatanTab";

export default function KeperawatanTab({ patient }: { patient: IGDPatientDetail }) {
  return <SharedKeperawatanTab kunjunganId={patient.id ?? ""} initialEntries={patient.asuhanKeperawatan} />;
}
