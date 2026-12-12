"use client";

// RJ Pemeriksaan Fisik — tipis: komponen shared (sama dengan IGD & RI), beda unit via props.
import type { RJPatientDetail } from "@/lib/data";
import PemeriksaanFisikTab from "@/components/shared/medical-records/pemeriksaan/PemeriksaanFisikTab";

export default function PemeriksaanRJTab({ patient }: { patient: RJPatientDetail }) {
  return <PemeriksaanFisikTab unit="RawatJalan" kunjunganId={patient.id} dokterFallback={patient.dokter} umur={patient.age} jenisKelamin={patient.gender} />;
}
