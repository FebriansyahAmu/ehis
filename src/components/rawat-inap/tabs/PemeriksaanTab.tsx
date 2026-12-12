"use client";

// RI Pemeriksaan Fisik — tipis: komponen shared (sama dengan IGD & RJ), beda unit via props.
// Dulu RI punya form lokal sendiri (tak tersimpan ke DB, tanpa Penunjang) — kini DB-wired + Penunjang.
import type { RawatInapPatientDetail } from "@/lib/data";
import PemeriksaanFisikTab from "@/components/shared/medical-records/pemeriksaan/PemeriksaanFisikTab";

export default function PemeriksaanTab({ patient }: { patient: RawatInapPatientDetail }) {
  return <PemeriksaanFisikTab unit="RawatInap" kunjunganId={patient.id} dokterFallback={patient.dpjp} umur={patient.age} jenisKelamin={patient.gender} />;
}
