"use client";

import { useCallback } from "react";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { KonfirmasiPetugasKedua } from "@/components/shared/petugas/KonfirmasiPetugasKedua";
import { konfirmasiPendampingResep, listPendampingResep } from "@/lib/api/resep/resep";
import type { BuktiPetugasDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { Bagian, BarisCentang, Kemajuan, PenandaObat, satuan } from "../layananShared";
import { EDUKASI_ITEMS } from "./isianSerah";

export function CekGandaNarPsi({ prefix, resepId, items, bukti, onBukti, selesai, onSelesai, tandaiKurang }: {
  prefix: string;
  resepId: string;
  items: FarmasiOrderItem[];
  bukti: BuktiPetugasDTO | null;
  onBukti: (bukti: BuktiPetugasDTO | null) => void;
  selesai: boolean;
  onSelesai: (v: boolean) => void;
  tandaiKurang: boolean;
}) {
  const ambil = useCallback((signal: AbortSignal) => listPendampingResep(resepId, signal), [resepId]);
  return (
    <Bagian
      id={`${prefix}-np`}
      ikon={ShieldCheck}
      judul="Cek ganda narkotika dan psikotropika"
      keterangan="Jumlah dan identitas dihitung bersama petugas kedua, lalu tercatat di register N/P."
      className={selesai && bukti ? "border-emerald-200" : undefined}
    >
      <ul className="mb-3 space-y-1.5" aria-label="Obat narkotika dan psikotropika">
        {items.map((it) => (
          <li key={it.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-800">
            <span className="font-semibold">{it.namaObat}</span>
            <span className="tabular-nums">{it.jumlah} {satuan(it)}</span>
            <PenandaObat item={it} />
          </li>
        ))}
      </ul>
      <div className="space-y-2">
        <KonfirmasiPetugasKedua
          id={`${prefix}-petugas2`}
          label="Petugas pendamping"
          ket="Dahulukan petugas Farmasi. Perawat, bidan, atau dokter hanya bila tidak ada petugas Farmasi lain"
          kosong="Belum ada petugas lain yang punya akun. Daftarkan dulu di Master Pengguna"
          galat={tandaiKurang ? "Petugas pendamping belum mengonfirmasi" : null}
          ambil={ambil}
          konfirmasi={(input) => konfirmasiPendampingResep(resepId, input)}
          bukti={bukti}
          onBukti={onBukti}
        />
        <BarisCentang id={`${prefix}-npok`} checked={selesai} onChange={onSelesai} invalid={tandaiKurang}>
          Jumlah, nama, dan kedaluwarsa sudah dihitung bersama petugas pendamping
        </BarisCentang>
      </div>
    </Bagian>
  );
}

export function EdukasiPasien({ prefix, value, onChange }: {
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
