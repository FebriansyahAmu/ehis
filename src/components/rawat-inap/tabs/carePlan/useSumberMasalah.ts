"use client";

// Sumber masalah rencana asuhan dari data kunjungan yang SUDAH ada (anti-redundan, PAP 1.1
// "berdasarkan hasil asesmen awal"): diagnosa medis (tab Diagnosa) + diagnosa keperawatan SDKI
// (tab Keperawatan). Dimuat saat dialog dibuka; satu sumber gagal/tanpa izin tak menutup lainnya.

import { useEffect, useState } from "react";
import { getDiagnosa } from "@/lib/api/diagnosa/diagnosa";
import { getAsuhanKeperawatan } from "@/lib/api/keperawatan/asuhanKeperawatan";
import type { GoalInput } from "./carePlanShared";

export interface OpsiSumber {
  id: string;
  jenis: "Diagnosa" | "Keperawatan";
  kode: string;
  nama: string;
  keterangan: string;
  /** Sasaran perawat siap pakai (SLKI + SIKI) — hanya untuk diagnosa keperawatan. */
  sasaran?: GoalInput;
}

export interface SumberMasalah {
  memuat: boolean;
  diagnosa: OpsiSumber[];
  keperawatan: OpsiSumber[];
  galat: string | null;
}

const KOSONG: SumberMasalah = { memuat: false, diagnosa: [], keperawatan: [], galat: null };

export function useSumberMasalah(kunjunganId: string, aktif: boolean): SumberMasalah {
  const [state, setState] = useState<SumberMasalah>(KOSONG);

  useEffect(() => {
    if (!aktif) return;
    const ac = new AbortController();
    // Penanda memuat dipasang lewat microtask agar tidak setState sinkron di dalam effect.
    queueMicrotask(() => { if (!ac.signal.aborted) setState((s) => ({ ...s, memuat: true, galat: null })); });

    Promise.allSettled([getDiagnosa(kunjunganId, ac.signal), getAsuhanKeperawatan(kunjunganId, ac.signal)])
      .then(([dx, kep]) => {
        if (ac.signal.aborted) return;
        const diagnosa: OpsiSumber[] = dx.status === "fulfilled"
          ? dx.value.items.map((d) => ({
              id: d.id,
              jenis: "Diagnosa",
              kode: d.kodeIcd10,
              nama: d.namaDiagnosis,
              keterangan: `${d.tipe} · ${d.status}`,
            }))
          : [];
        const keperawatan: OpsiSumber[] = kep.status === "fulfilled"
          ? kep.value.filter((a) => a.aktif).map((a) => {
              const durasi = Number(a.tujuanDurasi);
              const batas = durasi > 0 ? (a.tujuanUnit === "Hari" ? `${durasi}×24 jam` : `${durasi} jam`) : "";
              const intervensi = [
                ...a.intervensi.observasi.map((t) => `Observasi: ${t}`),
                ...a.intervensi.terapeutik.map((t) => `Terapeutik: ${t}`),
                ...a.intervensi.edukasi.map((t) => `Edukasi: ${t}`),
                ...a.intervensi.kolaborasi.map((t) => `Kolaborasi: ${t}`),
              ];
              return {
                id: a.id,
                jenis: "Keperawatan",
                kode: a.kodeSdki,
                nama: a.diagnosa,
                keterangan: a.penyebab ? `b.d. ${a.penyebab}` : a.perawat,
                sasaran: {
                  ppa: "Perawat",
                  target: a.kriteriaHasil.length
                    ? `Masalah teratasi dengan kriteria hasil: ${a.kriteriaHasil.join("; ")}`
                    : `Masalah ${a.diagnosa.toLowerCase()} teratasi`,
                  indikator: a.kriteriaHasil.length ? "Kriteria hasil SLKI" : "",
                  targetWaktu: batas,
                  intervensi,
                },
              };
            })
          : [];
        const gagal = dx.status === "rejected" && kep.status === "rejected";
        setState({ memuat: false, diagnosa, keperawatan, galat: gagal ? "Diagnosa & asuhan keperawatan tidak dapat dimuat." : null });
      });
    return () => ac.abort();
  }, [kunjunganId, aktif]);

  return state;
}
