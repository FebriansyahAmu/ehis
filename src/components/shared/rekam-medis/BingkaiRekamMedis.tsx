"use client";

import type { ReactNode } from "react";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useNamaTab } from "@/hooks/useNamaTab";

export interface PasienRekamMedis {
  name: string;
  noRM: string;
}

export function BingkaiRekamMedis({ patient, children }: { patient: PasienRekamMedis; children: ReactNode }) {
  useNamaTab(patient.name, patient.noRM);

  return (
    <PemilikDraf value={sebutPasien(patient)}>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </PemilikDraf>
  );
}
