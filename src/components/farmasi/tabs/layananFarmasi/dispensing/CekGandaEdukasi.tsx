"use client";

// Cek ganda narkotika/psikotropika (dua petugas) dan edukasi pasien saat penyerahan (PMK 72/2016:
// penyerahan disertai pemberian informasi obat).

import { GraduationCap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { Bagian, BarisCentang, Kemajuan, PenandaObat } from "../layananShared";

export const EDUKASI_ITEMS = [
  "Cara penggunaan dan aturan pakai telah dijelaskan",
  "Efek samping umum telah disampaikan",
  "Cara penyimpanan obat telah diinformasikan",
  "Pasien / keluarga memahami instruksi",
] as const;

export function CekGandaNarPsi({
  prefix, items, petugas, onPetugas, selesai, onSelesai, galatPetugas, galatSelesai,
}: {
  prefix: string;
  items: FarmasiOrderItem[];
  petugas: string;
  onPetugas: (v: string) => void;
  selesai: boolean;
  onSelesai: (v: boolean) => void;
  galatPetugas: boolean;
  galatSelesai: boolean;
}) {
  if (items.length === 0) return null;
  const idPetugas = `${prefix}-petugas2`;
  return (
    <Bagian
      id={`${prefix}-np`}
      ikon={ShieldCheck}
      judul="Cek ganda narkotika / psikotropika"
      keterangan="Jumlah & identitas dihitung bersama petugas kedua, lalu tercatat di register N/P."
      className={selesai && petugas.trim() ? "border-emerald-200" : undefined}
    >
      <ul className="mb-3 space-y-1.5" aria-label="Obat narkotika/psikotropika">
        {items.map((it) => (
          <li key={it.id} className="flex flex-wrap items-center gap-2 text-xs text-slate-800">
            <span className="font-semibold">{it.namaObat}</span>
            <PenandaObat item={it} />
          </li>
        ))}
      </ul>
      <div className="grid gap-3 @2xl:grid-cols-2 @2xl:items-end">
        <div className="space-y-1">
          <Label htmlFor={idPetugas} className="text-[11px] text-slate-600">
            Petugas pendamping <span aria-hidden="true" className="text-rose-600">*</span>
          </Label>
          <Input
            id={idPetugas}
            required
            autoComplete="off"
            value={petugas}
            onChange={(e) => onPetugas(e.target.value)}
            aria-invalid={galatPetugas || undefined}
            aria-describedby={galatPetugas ? `${idPetugas}-galat` : undefined}
            placeholder="Nama apoteker / TTK kedua"
            className="h-8 md:text-xs"
          />
          {galatPetugas && <p id={`${idPetugas}-galat`} className="text-[11px] text-rose-700">Isi nama petugas pendamping.</p>}
        </div>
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
