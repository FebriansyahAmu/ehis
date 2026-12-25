"use client";

import type { ReactNode } from "react";
import RecordGateScreen, { type RecordGateVariant } from "@/components/shared/RecordGateScreen";
import { BingkaiRekamMedis, type PasienRekamMedis } from "./BingkaiRekamMedis";
import { LayarMuatan, type AsalLayar } from "./LayarMuatan";
import type { IsiRekamMedis, MuatanRekamMedis } from "./useRekamMedis";

export interface AsalRekamMedis extends AsalLayar {
  belumDiterima: readonly string[];
  petunjuk: string;
}

function alasanDitahan(status: string, belumDiterima: readonly string[]): RecordGateVariant | null {
  if (status === "Cancelled") return "dibatalkan";
  return belumDiterima.includes(status) ? "belum-diterima" : null;
}

export function LayarRekamMedis<P extends PasienRekamMedis>({ rekam, asal, children }: {
  rekam: MuatanRekamMedis<P>;
  asal: AsalRekamMedis;
  children: (isi: IsiRekamMedis<P>) => ReactNode;
}) {
  const { data, galat, segar, muat } = rekam;
  const isi = data?.isi;
  const ditahan = isi ? alasanDitahan(isi.kunjungan.status, asal.belumDiterima) : null;
  const bisaDibuka = Boolean(isi) && !ditahan;

  return (
    <LayarMuatan nama="Rekam medis" asal={asal} isi={segar || bisaDibuka ? isi : undefined} galat={galat} onUlang={() => void muat()}>
      {({ patient, kunjungan }) =>
        ditahan ? (
          <BingkaiRekamMedis patient={patient}>
            <RecordGateScreen
              variant={ditahan}
              kunjunganId={kunjungan.id}
              nama={patient.name}
              noRm={patient.noRM}
              hint={asal.petunjuk}
              backHref={asal.href}
              backLabel={asal.label}
            />
          </BingkaiRekamMedis>
        ) : (
          children({ patient, kunjungan })
        )
      }
    </LayarMuatan>
  );
}
