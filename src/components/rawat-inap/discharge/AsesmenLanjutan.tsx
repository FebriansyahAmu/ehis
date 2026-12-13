"use client";

// Bagian asesmen: kebutuhan pelayanan lanjutan (AKP 5 EP d · KE 6) dan pengkajian kemampuan &
// kemauan belajar pasien/keluarga (KE 3 butir a–f). Hasil KE 3 dipakai saat memberi edukasi.

import { useId } from "react";
import { Switch } from "@/components/ui/switch";
import {
  ALAT_BANTU_OPSI, HAMBATAN_BELAJAR, HOMECARE_OPSI, KESEDIAAN, LAYANAN_LANJUTAN, PENDIDIKAN,
  type KesiapanBelajar,
} from "@/lib/discharge/katalogDischarge";
import type { Asesmen } from "./dischargeShared";
import { Bagian, ChipPilih, KELAS_INPUT, LabelIsian, PilihSatu, type Nada } from "./dpUi";

const NADA_KESEDIAAN: Record<string, Nada> = { bersedia: "aman", ragu: "waspada", menolak: "bahaya" };

function toggle(list: string[], v: string): string[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function DaftarChip({ id, label, opsi, nilai, disabled, onChange }: {
  id: string; label: string; opsi: readonly string[]; nilai: string[]; disabled: boolean; onChange: (v: string[]) => void;
}) {
  return (
    <div role="group" aria-labelledby={id} className="grid gap-1.5">
      <span id={id} className="text-xs font-medium text-slate-700">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {opsi.map((o) => <ChipPilih key={o} aktif={nilai.includes(o)} disabled={disabled} onClick={() => onChange(toggle(nilai, o))}>{o}</ChipPilih>)}
      </div>
    </div>
  );
}

function SakelarKebutuhan({ id, label, aktif, disabled, onChange }: { id: string; label: string; aktif: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} size="sm" checked={aktif} disabled={disabled} onCheckedChange={onChange} />
      <label htmlFor={id} className="text-xs font-medium text-slate-700">{label}</label>
    </div>
  );
}

export function AsesmenLanjutan({ asesmen, bisaUbah, onChange }: { asesmen: Asesmen; bisaUbah: boolean; onChange: (a: Asesmen) => void }) {
  const uid = useId();
  const set = (p: Partial<Asesmen>) => onChange({ ...asesmen, ...p });
  const kb = asesmen.kesiapanBelajar;
  const setKb = (p: Partial<KesiapanBelajar>) => set({ kesiapanBelajar: { ...kb, ...p } });
  const off = !bisaUbah;

  return (
    <>
      <Bagian judul="Kebutuhan pelayanan lanjutan" ket="Tindak lanjut ke faskes / layanan di luar RS (AKP 5 EP d · KE 6)">
        <div className="grid gap-4">
          <DaftarChip id={`${uid}-ll`} label="Layanan lanjutan yang direncanakan" opsi={LAYANAN_LANJUTAN} nilai={asesmen.layananLanjutan} disabled={off} onChange={(v) => set({ layananLanjutan: v })} />
          <div className="grid gap-4 @2xl:grid-cols-2">
            <div className="grid content-start gap-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-100">
              <SakelarKebutuhan id={`${uid}-hc`} label="Perlu home care" aktif={asesmen.kebutuhanHomecare} disabled={off} onChange={(v) => set({ kebutuhanHomecare: v, jenisHomecare: v ? asesmen.jenisHomecare : [] })} />
              {asesmen.kebutuhanHomecare && (
                <DaftarChip id={`${uid}-hcj`} label="Jenis home care" opsi={HOMECARE_OPSI} nilai={asesmen.jenisHomecare} disabled={off} onChange={(v) => set({ jenisHomecare: v })} />
              )}
            </div>
            <div className="grid content-start gap-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-100">
              <SakelarKebutuhan id={`${uid}-ab`} label="Perlu alat bantu / alat medis di rumah" aktif={asesmen.kebutuhanAlatBantu} disabled={off} onChange={(v) => set({ kebutuhanAlatBantu: v, alatBantu: v ? asesmen.alatBantu : [] })} />
              {asesmen.kebutuhanAlatBantu && (
                <DaftarChip id={`${uid}-abj`} label="Alat yang dibutuhkan" opsi={ALAT_BANTU_OPSI} nilai={asesmen.alatBantu} disabled={off} onChange={(v) => set({ alatBantu: v })} />
              )}
            </div>
          </div>
        </div>
      </Bagian>

      <Bagian judul="Kemampuan & kemauan belajar" ket="KE 3 — dinilai sebelum edukasi; hasilnya menentukan metode & materi edukasi">
        <div className="grid gap-4 @2xl:grid-cols-2">
          <div className="grid content-start gap-1.5">
            <LabelIsian id={`${uid}-pd`}>Kemampuan membaca / pendidikan</LabelIsian>
            <PilihSatu labelId={`${uid}-pd`} disabled={off} value={kb.pendidikan} onChange={(v) => setKb({ pendidikan: v })} opsi={PENDIDIKAN} />
          </div>
          <div className="grid content-start gap-1.5">
            <LabelIsian htmlFor={`${uid}-bhs`}>Bahasa yang dipahami</LabelIsian>
            <div className="flex flex-wrap items-center gap-3">
              <input id={`${uid}-bhs`} disabled={off} value={kb.bahasa} onChange={(e) => setKb({ bahasa: e.target.value })} className={`${KELAS_INPUT} max-w-56`} autoComplete="off" />
              <SakelarKebutuhan id={`${uid}-pj`} label="Perlu penerjemah / bahasa isyarat" aktif={kb.penerjemah} disabled={off} onChange={(v) => setKb({ penerjemah: v })} />
            </div>
          </div>
          <div className="@2xl:col-span-2">
            <DaftarChip id={`${uid}-hb`} label="Hambatan belajar (fisik, kognitif, emosional, motivasi, bahasa, budaya)" opsi={HAMBATAN_BELAJAR} nilai={kb.hambatan} disabled={off} onChange={(v) => setKb({ hambatan: v })} />
            {kb.hambatan.length === 0 && <p className="mt-1 text-[11px] text-slate-500">Kosongkan bila tidak ada hambatan.</p>}
          </div>
          <div className="grid content-start gap-1.5">
            <LabelIsian id={`${uid}-ks`} wajib>Kesediaan menerima informasi</LabelIsian>
            <PilihSatu labelId={`${uid}-ks`} disabled={off} value={kb.kesediaan} onChange={(v) => setKb({ kesediaan: v as KesiapanBelajar["kesediaan"] })} opsi={KESEDIAAN.map((o) => ({ ...o, nada: NADA_KESEDIAAN[o.value] }))} />
          </div>
          <div className="grid content-start gap-1.5">
            <LabelIsian htmlFor={`${uid}-nl`}>Nilai, keyakinan & pilihan pasien</LabelIsian>
            <input id={`${uid}-nl`} disabled={off} value={kb.nilai} onChange={(e) => setKb({ nilai: e.target.value })} placeholder="Mis. menolak produk darah, pantangan makanan" className={KELAS_INPUT} autoComplete="off" />
          </div>
        </div>
      </Bagian>
    </>
  );
}
