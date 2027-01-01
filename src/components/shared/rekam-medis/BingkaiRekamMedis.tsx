"use client";

import type { ReactNode } from "react";
import { BilahAkses } from "@/components/shared/akses/BilahAkses";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useNamaTab } from "@/hooks/useNamaTab";
import { adalahUuid } from "@/lib/core/uuid";

export interface PasienRekamMedis {
  name: string;
  noRM: string;
}

export function BingkaiRekamMedis({ patient, kunjunganId, children }: { patient: PasienRekamMedis; kunjunganId?: string; children: ReactNode }) {
  useNamaTab(patient.name, patient.noRM);

  return (
    <PemilikDraf value={sebutPasien(patient)}>
      <div className="flex min-h-0 flex-1 flex-col">
        {kunjunganId && adalahUuid(kunjunganId) && <BilahAkses kunjunganId={kunjunganId} subjek={sebutPasien(patient)} />}
        {children}
      </div>
    </PemilikDraf>
  );
}
