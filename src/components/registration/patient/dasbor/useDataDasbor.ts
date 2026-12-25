import { useCallback, useMemo } from "react";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { listPatientBilling } from "@/lib/api/billing/projection";
import { listJadwalKontrolByPatient } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import { listRiwayatPasien } from "@/lib/api/kunjungan";
import { listSpriPasien } from "@/lib/api/spri/spri";
import type { PatientMaster } from "@/lib/data";
import type { Ingatan } from "@/lib/ingatan/ingatan";
import { dtoToKunjunganRecord } from "../kunjunganRiwayatApi";
import { dtoToBillingRecord } from "../patientBillingApi";
import { UUID_RE } from "./dasborShared";
import { ingatanJadwal, ingatanRiwayat, ingatanSpri, ingatanTagihan } from "./ingatanDasbor";

type AmbilPasien<T> = (pasienId: string, signal: AbortSignal) => Promise<T>;

const ambilRiwayat = async (id: string, signal: AbortSignal) => (await listRiwayatPasien(id, signal)).map(dtoToKunjunganRecord);
const ambilTagihan = async (id: string, signal: AbortSignal) => (await listPatientBilling(id, signal)).map(dtoToBillingRecord);

function useMuatPasien<T>(ingatan: Ingatan<T | null>, id: string, ambil: AmbilPasien<T>) {
  return useMuatIngat(
    ingatan,
    id,
    useCallback(async (signal: AbortSignal) => (UUID_RE.test(id) ? ambil(id, signal) : null), [id, ambil]),
  );
}

export function useDataDasbor(identitas: PatientMaster) {
  const { id } = identitas;
  const riwayat = useMuatPasien(ingatanRiwayat, id, ambilRiwayat);
  const tagihan = useMuatPasien(ingatanTagihan, id, ambilTagihan);
  const jadwal = useMuatPasien(ingatanJadwal, id, listJadwalKontrolByPatient);
  const spri = useMuatPasien(ingatanSpri, id, listSpriPasien);

  const pasien = useMemo<PatientMaster>(
    () => ({
      ...identitas,
      riwayatKunjungan: riwayat.data ?? identitas.riwayatKunjungan,
      billing: tagihan.data ?? identitas.billing,
    }),
    [identitas, riwayat.data, tagihan.data],
  );

  return {
    isDb: UUID_RE.test(id),
    pasien,
    jadwal,
    spri,
    riwayatSegar: riwayat.segar,
    galat: riwayat.galat ?? tagihan.galat ?? spri.galat ?? (jadwal.data && jadwal.galat),
    muatAktivitas: () => Promise.all([riwayat.muat(), tagihan.muat()]),
    muatSemua: () => Promise.all([riwayat.muat(), tagihan.muat(), jadwal.muat(), spri.muat()]),
  };
}
