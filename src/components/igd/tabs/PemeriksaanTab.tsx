"use client";

// IGD Pemeriksaan Fisik — tipis: komponen shared (sama dengan RI & RJ), beda unit via props.
import type { IGDPatientDetail } from "@/lib/data";
import PemeriksaanFisikTab from "@/components/shared/medical-records/pemeriksaan/PemeriksaanFisikTab";

export default function PemeriksaanTab({ patient }: { patient: IGDPatientDetail }) {
  return <PemeriksaanFisikTab unit="IGD" kunjunganId={patient.id ?? ""} dokterFallback={patient.doctor} umur={patient.age} jenisKelamin={patient.gender} />;
}
