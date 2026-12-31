"use client";

import dynamic from "next/dynamic";
import { useCan } from "@/components/auth/Can";
import { susunPasienIgd } from "@/components/igd/susunPasienIgd";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import type { PasienRekamMedis } from "@/components/shared/rekam-medis/BingkaiRekamMedis";
import { LayarRekamMedis, type AsalRekamMedis } from "@/components/shared/rekam-medis/LayarRekamMedis";
import { sumberRekamMedis, useRekamMedis } from "@/components/shared/rekam-medis/useRekamMedis";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import type { IGDPatientDetail, RawatInapPatientDetail } from "@/lib/data";
import { HALAMAN_AREA, pindahHalaman, type HalamanInap } from "@/lib/kunjungan/alamatRekam";
import RIRecordShell from "./RIRecordShell";
import { susunPasienRi } from "./susunPasienRi";

const RekamIgd = dynamic(() => import("@/components/igd/IGDRecordShell"), {
  loading: () => <LayarMemuat label="Memuat rekam medis" />,
});

type PasienInap = PasienRekamMedis & ({ igd: IGDPatientDetail } | { inap: RawatInapPatientDetail });

const ASAL: Record<HalamanInap, AsalRekamMedis> = {
  RawatInap: {
    href: HALAMAN_AREA.RawatInap.href,
    label: "Ke Worklist Rawat Inap",
    belumDiterima: ["Registered"],
    petunjuk: 'Terima order melalui "Order Masuk — Menunggu Diterima" di worklist bangsal Rawat Inap, lalu rekam medis dapat dibuka.',
  },
  Intensif: {
    href: HALAMAN_AREA.Intensif.href,
    label: "Ke Perawatan Intensif",
    belumDiterima: ["Registered"],
    petunjuk: 'Terima pasiennya di tab "Menunggu masuk" Perawatan Intensif, lalu rekam medisnya bisa dibuka.',
  },
};

async function susunPasien(kunjungan: KunjunganDTO, signal: AbortSignal): Promise<PasienInap> {
  if (kunjungan.unit === "IGD") {
    const igd = await susunPasienIgd(kunjungan, signal);
    return { name: igd.name, noRM: igd.noRM, igd };
  }
  const inap = await susunPasienRi(kunjungan, signal);
  return { name: inap.name, noRM: inap.noRM, inap };
}

const SUMBER = sumberRekamMedis(["RawatInap", "IGD"], susunPasien);

export default function RIRecordResolver({ id, area }: { id: string; area: HalamanInap }) {
  const rekam = useRekamMedis(SUMBER, id);
  const bolehIntensif = useCan()("clinical.intensif", "read");
  const { gantiKunjungan, muat } = rekam;

  return (
    <LayarRekamMedis rekam={rekam} asal={ASAL[area]} arahkan={(kunjungan) => pindahHalaman(kunjungan, area, bolehIntensif)}>
      {({ patient, kunjungan }) => {
        const terhubung = { kunjungan, gantiKunjungan, muat };
        return "igd" in patient
          ? <RekamIgd patient={patient.igd} terhubung={terhubung} halaman={HALAMAN_AREA[area]} />
          : <RIRecordShell patient={patient.inap} terhubung={terhubung} area={area} />;
      }}
    </LayarRekamMedis>
  );
}
