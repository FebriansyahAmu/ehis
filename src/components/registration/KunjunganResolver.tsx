"use client";

import { useCallback } from "react";
import { notFound } from "next/navigation";
import { LayarGalat } from "@/components/layout/LayarGalat";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useDiPeramban } from "@/hooks/useDiPeramban";
import { useMuat } from "@/hooks/useMuat";
import { ApiError } from "@/lib/api/client";
import { getDokter } from "@/lib/api/dokter";
import { getKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getPatient } from "@/lib/api/patients";
import { patientMasterData, type KunjunganRecord, type PatientMaster } from "@/lib/data";
import { getMergedPatient, useRegistrationStore } from "@/lib/registration/registrationStore";
import KunjunganDetailPage from "./KunjunganDetailPage";
import { dtoToPatientMaster } from "./pasien-list/pasienListApi";
import { UUID_RE } from "./patient/dasbor/dasborShared";
import { dtoDetailToKunjunganRecord } from "./patient/kunjunganRiwayatApi";

interface IsiKunjungan {
  pasien: PatientMaster;
  kunjungan: KunjunganRecord;
}

interface Hasil {
  isi: IsiKunjungan | null;
}

function isiContoh(pasien: PatientMaster | undefined, kunjunganId: string): IsiKunjungan | null {
  const kunjungan = pasien?.riwayatKunjungan.find((k) => k.id === kunjunganId);
  return pasien && kunjungan ? { pasien, kunjungan } : null;
}

async function namaDpjp(dpjpId: string | null, signal: AbortSignal): Promise<string | undefined> {
  if (!dpjpId) return undefined;
  try {
    return (await getDokter(dpjpId, signal)).namaTampil;
  } catch {
    return undefined;
  }
}

async function cariKunjungan(id: string, signal: AbortSignal): Promise<KunjunganDTO | null> {
  if (!UUID_RE.test(id)) return null;
  try {
    return await getKunjungan(id, signal);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

async function ambilIsi(noRM: string, kunjunganId: string, signal: AbortSignal): Promise<Hasil> {
  if (isiContoh(getMergedPatient(noRM), kunjunganId)) return { isi: null };
  const dto = await cariKunjungan(kunjunganId, signal);
  if (!dto) return { isi: null };
  const [dpjpNama, pasien] = await Promise.all([namaDpjp(dto.dpjpId, signal), getPatient(dto.pasien.id, signal)]);
  return { isi: { pasien: dtoToPatientMaster(pasien), kunjungan: dtoDetailToKunjunganRecord(dto, { dpjpNama }) } };
}

export default function KunjunganResolver({ noRM, kunjunganId }: { noRM: string; kunjunganId: string }) {
  useRegistrationStore();
  const diPeramban = useDiPeramban();
  const ambil = useCallback((signal: AbortSignal) => ambilIsi(noRM, kunjunganId, signal), [noRM, kunjunganId]);
  const { data, galat, memuat, muat } = useMuat(ambil);

  const isi = isiContoh(diPeramban ? getMergedPatient(noRM) : patientMasterData[noRM], kunjunganId) ?? data?.isi;

  if (isi) {
    return (
      <PemilikDraf value={sebutPasien(isi.pasien)}>
        <KunjunganDetailPage patient={isi.pasien} kunjungan={isi.kunjungan} onBerubah={() => void muat()} />
      </PemilikDraf>
    );
  }
  if (!diPeramban || (memuat && !data)) return <LayarMemuat label="Memuat data kunjungan" />;
  if (galat) return <LayarGalat judul="Data kunjungan belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />;
  notFound();
}
