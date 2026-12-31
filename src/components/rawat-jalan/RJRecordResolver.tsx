"use client";

import { LayarRekamMedis, type AsalRekamMedis } from "@/components/shared/rekam-medis/LayarRekamMedis";
import { sumberRekamMedis, useRekamMedis } from "@/components/shared/rekam-medis/useRekamMedis";
import { listDpjpTersedia } from "@/lib/api/master/dpjpTersedia";
import { getPatient } from "@/lib/api/patients";
import { dtoToRJPatientDetail } from "./rjDetailApi";
import RJRecordShell from "./RJRecordShell";
import { useTungguNomorFarmasi } from "./useTungguNomorFarmasi";

const ASAL: AsalRekamMedis = {
  href: "/ehis-care/rawat-jalan",
  label: "Ke Worklist Rawat Jalan",
  belumDiterima: ["Registered", "Queued"],
  petunjuk: 'Terima pasien melalui worklist Rawat Jalan (panggil pasien, lalu tombol "Terima"), setelah itu rekam medis dapat dibuka.',
};

const SUMBER = sumberRekamMedis(["RawatJalan"], async (kunjungan, signal) => {
  const { dpjpId } = kunjungan;
  const [pasien, dokter] = await Promise.all([
    getPatient(kunjungan.pasien.id, signal),
    dpjpId ? listDpjpTersedia(signal).catch(() => []) : [],
  ]);
  return dtoToRJPatientDetail(kunjungan, pasien, dokter.find((d) => d.dokterId === dpjpId)?.nama);
});

export default function RJRecordResolver({ id }: { id: string }) {
  const rekam = useRekamMedis(SUMBER, id);
  const { data, muat } = rekam;
  useTungguNomorFarmasi(data?.isi?.kunjungan, muat);

  return (
    <LayarRekamMedis rekam={rekam} asal={ASAL}>
      {({ patient }) => <RJRecordShell patient={patient} onBerubah={() => void muat()} />}
    </LayarRekamMedis>
  );
}
