"use client";

import { LayarRekamMedis, type AsalRekamMedis } from "@/components/shared/rekam-medis/LayarRekamMedis";
import { sumberRekamMedis, useRekamMedis } from "@/components/shared/rekam-medis/useRekamMedis";
import { getDokter } from "@/lib/api/dokter";
import { getPatient } from "@/lib/api/patients";
import { dtoToIGDPatientDetail } from "./igdDetailApi";
import IGDRecordShell from "./IGDRecordShell";

const ASAL: AsalRekamMedis = {
  href: "/ehis-care/igd",
  label: "Ke Board IGD",
  belumDiterima: ["Registered"],
  petunjuk: 'Terima pasien melalui board IGD (tombol "Terima" dan pilih bed), lalu rekam medis dapat dibuka.',
};

const SUMBER = sumberRekamMedis("IGD", async (kunjungan, signal) => {
  const [pasien, dpjp] = await Promise.all([
    getPatient(kunjungan.pasien.id, signal),
    kunjungan.dpjpId ? getDokter(kunjungan.dpjpId, signal).catch(() => null) : null,
  ]);
  return dtoToIGDPatientDetail(kunjungan, pasien, { dpjpNama: dpjp?.namaTampil });
});

export default function IGDRecordResolver({ id }: { id: string }) {
  const rekam = useRekamMedis(SUMBER, id);
  const { gantiKunjungan, muat } = rekam;

  return (
    <LayarRekamMedis rekam={rekam} asal={ASAL}>
      {({ patient, kunjungan }) => <IGDRecordShell patient={patient} terhubung={{ kunjungan, gantiKunjungan, muat }} />}
    </LayarRekamMedis>
  );
}
