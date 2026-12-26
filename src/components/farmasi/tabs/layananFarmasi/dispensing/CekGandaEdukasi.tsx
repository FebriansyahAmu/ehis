"use client";

// Cek ganda narkotika/psikotropika (dua petugas) dan edukasi pasien saat penyerahan (PMK 72/2016:
// penyerahan disertai pemberian informasi obat).

import { useCallback } from "react";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { PilihPetugasKedua } from "@/components/shared/petugas/PilihPetugasKedua";
import { listPendampingResep } from "@/lib/api/resep/resep";
import { Bagian, BarisCentang, Kemajuan, PenandaObat } from "../layananShared";
import { EDUKASI_ITEMS } from "./isianSerah";

export function CekGandaNarPsi({
  prefix, resepId, items, petugas, onPetugas, selesai, onSelesai, galatPetugas, galatSelesai,
}: {
  prefix: string;
  resepId: string;
  items: FarmasiOrderItem[];
  petugas: string;
  onPetugas: (v: string) => void;
  selesai: boolean;
  onSelesai: (v: boolean) => void;
  galatPetugas: boolean;
  galatSelesai: boolean;
}) {
  const ambil = useCallback((signal: AbortSignal) => listPendampingResep(resepId, signal), [resepId]);
  return (
    <Bagian
      id={`${prefix}-np`}
      ikon={ShieldCheck}
      judul="Cek ganda narkotika / psikotropika"
      keterangan="Jumlah & identitas dihitung bersama petugas kedua, lalu tercatat di register N/P."
      className={selesai && petugas ? "border-emerald-200" : undefined}
    >
      <ul className="mb-3 space-y-1.5" aria-label="Obat narkotika/psikotropika">
        {items.map((it) => (
          <li key={it.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-800">
            <span className="font-semibold">{it.namaObat}</span>
            <PenandaObat item={it} />
          </li>
        ))}
      </ul>
      <div className="grid gap-3 @2xl:grid-cols-2 @2xl:items-start">
        <PilihPetugasKedua
          id={`${prefix}-petugas2`}
          label="Petugas pendamping"
          ket="Apoteker atau tenaga teknis kefarmasian yang ikut menghitung"
          kosong="Belum ada apoteker atau tenaga teknis kefarmasian lain. Daftarkan dulu di Master Pengguna"
          galat={galatPetugas ? "Pilih petugas pendamping" : null}
          nilai={petugas}
          ambil={ambil}
          onPilih={onPetugas}
        />
        <BarisCentang id={`${prefix}-npok`} checked={selesai} onChange={onSelesai} invalid={galatSelesai}>
          Cek ganda sudah dilakukan bersama petugas pendamping
        </BarisCentang>
      </div>
    </Bagian>
  );
}

export function EdukasiPasien({
  prefix, value, onChange,
}: {
  prefix: string;
  value: boolean[];
  onChange: (v: boolean[]) => void;
}) {
  const n = value.filter(Boolean).length;
  const semua = n === EDUKASI_ITEMS.length;
  return (
    <Bagian
      id={`${prefix}-edu`}
      ikon={GraduationCap}
      judul="Edukasi pasien"
      keterangan="Dianjurkan sebelum obat diserahkan."
      aksi={
        <>
          <Kemajuan n={n} total={EDUKASI_ITEMS.length} />
          <Button type="button" size="xs" variant="ghost" className="text-slate-600" onClick={() => onChange(EDUKASI_ITEMS.map(() => !semua))}>
            {semua ? "Kosongkan" : "Centang semua"}
          </Button>
        </>
      }
    >
      <fieldset>
        <legend className="sr-only">Butir edukasi</legend>
        <div className="grid gap-0.5 @2xl:grid-cols-2">
          {EDUKASI_ITEMS.map((t, i) => (
            <BarisCentang
              key={t}
              id={`${prefix}-edu-${i}`}
              checked={value[i]}
              onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))}
            >
              {t}
            </BarisCentang>
          ))}
        </div>
      </fieldset>
    </Bagian>
  );
}
