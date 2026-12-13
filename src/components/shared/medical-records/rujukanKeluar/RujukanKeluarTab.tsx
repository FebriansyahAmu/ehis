"use client";

// Tab Rujukan Keluar — SATU komponen untuk IGD · Rawat Inap · Rawat Jalan (pembungkus RujukanKeluarPane).
// Pasien nyata (kunjungan UUID): semua bahan dari server (GET /kunjungan/:id/rujukan/konteks) —
// jalur JKN (payload V-Claim Rujukan/2.0/insert, jnsPelayanan dari SEP) atau surat RS umum ditentukan server.
// Pasien demo (non-UUID): konteks contoh disusun dari data mock, terbit lokal tanpa tersimpan.
// Tiap unit cukup memetakan pasiennya ke `RujukanPasien` (tipe sempit, bukan fork).

import { useMemo } from "react";
import type { IGDDiagnosa } from "@/lib/data";
import type { RujukanKonteksDTO } from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { localYmd } from "@/lib/time/localTime";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import RujukanKeluarPane from "./RujukanKeluarPane";

export type UnitRujukan = "IGD" | "RI" | "RJ";

export interface RujukanPasien {
  id: string;
  name: string;
  noRM: string;
  gender: "L" | "P";
  tanggalLahir: string;
  penjamin: string;
  noBpjs?: string;
  dokter: string;
  diagnosa: IGDDiagnosa[];
}

function konteksDemo(p: RujukanPasien, unit: UnitRujukan, rsNama: string): RujukanKonteksDTO {
  const bpjs = /bpjs/i.test(p.penjamin);
  const hariIni = localYmd(new Date());
  return {
    jenis: bpjs ? "jkn" : "umum",
    alasanUmum: bpjs ? null : "Penjamin kunjungan bukan BPJS — surat rujukan RS tanpa V-Claim.",
    sep: bpjs ? { noSep: "0301R0011226V000123", tglSep: hariIni, jnsPelayanan: unit === "RI" ? "1" : "2" } : null,
    peserta: {
      nama: p.name,
      noKartuSamar: p.noBpjs ? `•••• ${p.noBpjs.slice(-4)}` : "",
      noMr: p.noRM,
      tglLahir: p.tanggalLahir,
      kelamin: p.gender === "L" ? "Laki-Laki" : "Perempuan",
      jnsPeserta: p.penjamin.replace(/_/g, " "),
    },
    asal: { kode: "0301R001", nama: rsNama },
    dokterPerujuk: p.dokter,
    user: p.dokter,
    diagnosa: p.diagnosa.map((d) => ({ id: d.id, kode: d.kodeIcd10, nama: d.namaDiagnosis, tipe: d.tipe, status: d.status ?? "Pasti" })),
    hariIni,
  };
}

export default function RujukanKeluarTab({ patient, unit }: { patient: RujukanPasien; unit: UnitRujukan }) {
  const rs = useRsProfil();
  const demo = useMemo(() => konteksDemo(patient, unit, rs.nama), [patient, unit, rs.nama]);
  return <RujukanKeluarPane kunjunganId={patient.id} demo={demo} />;
}
