"use client";

import { LayarRekamMedis, type AsalRekamMedis } from "@/components/shared/rekam-medis/LayarRekamMedis";
import { sumberRekamMedis, useRekamMedis } from "@/components/shared/rekam-medis/useRekamMedis";
import { listActiveBedAllocations } from "@/lib/api/bedAllocation";
import { getDokter } from "@/lib/api/dokter";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatient } from "@/lib/api/patients";
import { getTree } from "@/lib/api/ruangan";
import type { RIKelas } from "@/lib/data";
import { dtoToRawatInapPatientDetail, type RIDetailOpts } from "./riDetailApi";
import { riKelasOf, riRoomsFromTree } from "./riLandingShared";
import RIRecordShell from "./RIRecordShell";

const ASAL: AsalRekamMedis = {
  href: "/ehis-care/rawat-inap",
  label: "Ke Worklist Rawat Inap",
  belumDiterima: ["Registered"],
  petunjuk: 'Terima order melalui "Order Masuk — Menunggu Diterima" di worklist bangsal Rawat Inap, lalu rekam medis dapat dibuka.',
};

const KELAS: readonly RIKelas[] = ["VIP", "Kelas_1", "Kelas_2", "Kelas_3", "ICU", "HCU", "Isolasi"];

async function ambilPenempatan(
  { id, ruanganId, kelas }: KunjunganDTO,
  signal: AbortSignal,
): Promise<Pick<RIDetailOpts, "ruanganNama" | "noBed" | "kelas">> {
  const [ruangan, alokasi] = await Promise.all([
    getTree(signal).then(riRoomsFromTree).catch(() => []),
    listActiveBedAllocations(undefined, signal).catch(() => []),
  ]);
  const milik = alokasi.filter((a) => a.kunjunganId === id);
  const ditempati = milik.find((a) => a.status === "Occupied") ?? milik[0];
  const kamar = ruangan.find((r) => r.id === ruanganId);
  return {
    ruanganNama: kamar?.name,
    noBed: ruangan.flatMap((r) => r.beds).find((b) => b.id === ditempati?.bedId)?.kode,
    kelas: kamar ? riKelasOf(kamar) : KELAS.find((k) => k === kelas),
  };
}

const SUMBER = sumberRekamMedis("RawatInap", async (kunjungan, signal) => {
  const [pasien, dpjp, penempatan] = await Promise.all([
    getPatient(kunjungan.pasien.id, signal),
    kunjungan.dpjpId ? getDokter(kunjungan.dpjpId, signal).catch(() => null) : null,
    ambilPenempatan(kunjungan, signal),
  ]);
  return dtoToRawatInapPatientDetail(kunjungan, pasien, {
    ...penempatan,
    dpjpNama: dpjp?.namaTampil,
    spesialis: dpjp?.spesialisLabel,
  });
});

export default function RIRecordResolver({ id }: { id: string }) {
  const rekam = useRekamMedis(SUMBER, id);
  const { gantiKunjungan, muat } = rekam;

  return (
    <LayarRekamMedis rekam={rekam} asal={ASAL}>
      {({ patient, kunjungan }) => <RIRecordShell patient={patient} terhubung={{ kunjungan, gantiKunjungan, muat }} />}
    </LayarRekamMedis>
  );
}
