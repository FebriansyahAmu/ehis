"use client";

import { useCallback, useState } from "react";
import { notFound } from "next/navigation";
import { LayarGalat } from "@/components/layout/LayarGalat";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import { PemilikDraf, sebutPasien } from "@/contexts/PemilikDraf";
import { useDiPeramban } from "@/hooks/useDiPeramban";
import { useMuat } from "@/hooks/useMuat";
import { ApiError } from "@/lib/api/client";
import { getPatient, searchPatients, type PatientDTO, type PatientListItemDTO } from "@/lib/api/patients";
import { patientMasterData, type PatientMaster } from "@/lib/data";
import { getMergedPatient, useRegistrationStore } from "@/lib/registration/registrationStore";
import PatientDashboard from "./PatientDashboard";
import { dtoToPatientMaster } from "./pasien-list/pasienListApi";
import { UUID_RE } from "./patient/dasbor/dasborShared";
import { ingatanPasien } from "./patient/dasbor/ingatanDasbor";

interface Hasil {
  pasien: PatientMaster | null;
}

async function cariPasien(id: string, signal: AbortSignal): Promise<PatientDTO | PatientListItemDTO | undefined> {
  if (!UUID_RE.test(id)) return (await searchPatients({ by: "rm", q: id, limit: 1 }, signal)).items[0];
  try {
    return await getPatient(id, signal);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return undefined;
    throw e;
  }
}

async function ambilPasien(id: string, signal: AbortSignal): Promise<Hasil> {
  if (getMergedPatient(id)) return { pasien: null };
  const dto = await cariPasien(id, signal);
  if (!dto) return { pasien: null };
  const pasien = dtoToPatientMaster(dto);
  ingatanPasien.simpan(pasien.id, pasien);
  ingatanPasien.simpan(pasien.noRM, pasien);
  return { pasien };
}

function hasilDiingat(id: string): Hasil | null {
  const pasien = ingatanPasien.ambil(id);
  return pasien && { pasien };
}

export default function PatientResolver({ id }: { id: string }) {
  useRegistrationStore();
  const diPeramban = useDiPeramban();
  const [ingat] = useState(() => hasilDiingat(id));
  const ambil = useCallback((signal: AbortSignal) => ambilPasien(id, signal), [id]);
  const { data, galat, memuat, segar, muat } = useMuat(ambil, ingat);

  const contoh = diPeramban ? getMergedPatient(id) : patientMasterData[id];
  const pasien = contoh ?? data?.pasien;

  if (pasien) {
    return (
      <PemilikDraf value={sebutPasien(pasien)}>
        <PatientDashboard key={pasien.id} identitas={{ pasien, segar, galat, muat }} />
      </PemilikDraf>
    );
  }
  if (!diPeramban || (memuat && !data)) return <LayarMemuat label="Memuat data pasien" />;
  if (galat) return <LayarGalat judul="Data pasien belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />;
  notFound();
}
