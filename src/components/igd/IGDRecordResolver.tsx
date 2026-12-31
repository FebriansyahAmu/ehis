"use client";

import { LayarRekamMedis, type AsalRekamMedis } from "@/components/shared/rekam-medis/LayarRekamMedis";
import { sumberRekamMedis, useRekamMedis } from "@/components/shared/rekam-medis/useRekamMedis";
import { HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import IGDRecordShell from "./IGDRecordShell";
import { susunPasienIgd } from "./susunPasienIgd";

const ASAL: AsalRekamMedis = {
  href: HALAMAN_AREA.IGD.href,
  label: "Ke Board IGD",
  belumDiterima: ["Registered"],
  petunjuk: 'Terima pasien melalui board IGD (tombol "Terima" dan pilih bed), lalu rekam medis dapat dibuka.',
};

const SUMBER = sumberRekamMedis(["IGD"], susunPasienIgd);

export default function IGDRecordResolver({ id }: { id: string }) {
  const rekam = useRekamMedis(SUMBER, id);
  const { gantiKunjungan, muat } = rekam;

  return (
    <LayarRekamMedis rekam={rekam} asal={ASAL}>
      {({ patient, kunjungan }) => <IGDRecordShell patient={patient} terhubung={{ kunjungan, gantiKunjungan, muat }} />}
    </LayarRekamMedis>
  );
}
