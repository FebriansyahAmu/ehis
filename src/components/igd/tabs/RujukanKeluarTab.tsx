"use client";

// Tab Rujukan Keluar IGD — pembungkus tipis RujukanKeluarPane (shared, unit-agnostic).
// Pasien nyata (kunjungan UUID): semua bahan dari server (GET /kunjungan/:id/rujukan/konteks) —
// jalur JKN (payload V-Claim Rujukan/2.0/insert) atau surat RS umum ditentukan server.
// Pasien demo (non-UUID): konteks contoh disusun dari data mock, terbit lokal tanpa tersimpan.

import { useMemo } from "react";
import type { IGDPatientDetail } from "@/lib/data";
import type { RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { localYmd } from "@/lib/time/localTime";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import RujukanKeluarPane from "@/components/shared/medical-records/rujukanKeluar/RujukanKeluarPane";

function konteksDemo(p: IGDPatientDetail, rsNama: string): RujukanKonteksDTO {
  const bpjs = /bpjs/i.test(p.penjamin);
  const hariIni = localYmd(new Date());
  return {
    jenis: bpjs ? "jkn" : "umum",
    alasanUmum: bpjs ? null : "Penjamin kunjungan bukan BPJS — surat rujukan RS tanpa V-Claim.",
    sep: bpjs ? { noSep: "0301R0011226V000123", tglSep: hariIni, jnsPelayanan: "2" } : null,
    peserta: {
      nama: p.name,
      noKartuSamar: p.noBpjs ? `•••• ${p.noBpjs.slice(-4)}` : "",
      noMr: p.noRM,
      tglLahir: p.tanggalLahir,
      kelamin: p.gender === "L" ? "Laki-Laki" : "Perempuan",
      jnsPeserta: p.penjamin,
    },
    asal: { kode: "0301R001", nama: rsNama },
    dokterPerujuk: p.doctor,
    user: p.doctor,
    diagnosa: p.diagnosa.map((d) => ({ id: d.id, kode: d.kodeIcd10, nama: d.namaDiagnosis, tipe: d.tipe, status: d.status ?? "Pasti" })),
    hariIni,
  };
}

export default function RujukanKeluarTab({ patient }: { patient: IGDPatientDetail }) {
  const rs = useRsProfil();
  const demo = useMemo(() => konteksDemo(patient, rs.nama), [patient, rs.nama]);
  return <RujukanKeluarPane kunjunganId={patient.id} demo={demo} />;
}
