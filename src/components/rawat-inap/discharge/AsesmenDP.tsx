"use client";

// Sub-tab Skrining & Asesmen Discharge Planning. Satu dokumen (append latest-wins) berisi:
//   Skrining P3 (PP 1 m, ≤ 24 jam) · Rencana pulang (AKP 5) · Pendamping & dukungan ·
//   Kebutuhan lanjutan + kesiapan belajar (KE 3) [AsesmenLanjutan] · Risiko LACE [LaceKartu] · Catatan.
// Kondisi KELUAR (sembuh/membaik/APS/rujuk/meninggal) sengaja TIDAK di sini — milik Disposisi
// di tab Pasien Pulang (satu sumber).

import { useId } from "react";
import { CircleAlert, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { cn } from "@/lib/ui/utils";
import { KRITERIA_SKRINING, TRANSPORTASI, TUJUAN_PULANG, type KunciSkrining } from "@/lib/discharge/katalogDischarge";
import {
  DUKUNGAN_KELUARGA, HUBUNGAN_CAREGIVER, KEMAMPUAN_CAREGIVER, KEPATUHAN_OBAT, type Asesmen,
} from "./dischargeShared";
import type { AnalisisDP } from "./analisisDP";
import { AsesmenLanjutan } from "./AsesmenLanjutan";
import { LaceKartu } from "./LaceKartu";
import { Bagian, KELAS_INPUT, LabelIsian, Lencana, PilihSatu, fmtWaktu, type Nada, type OpsiSatu } from "./dpUi";

const opsiTeks = (arr: readonly string[]): OpsiSatu[] => arr.map((v) => ({ value: v, label: v }));
const NADA_KEMAMPUAN: Record<string, Nada> = { "Mampu": "aman", "Perlu Pendampingan": "waspada", "Tidak Mampu": "bahaya" };
const NADA_DUKUNGAN: Record<string, Nada> = { "Ada & Mampu": "aman", "Ada tapi Terbatas": "waspada", "Tidak Ada": "bahaya" };
const NADA_PATUH: Record<string, Nada> = { "Patuh": "aman", "Kadang": "waspada", "Tidak Patuh": "bahaya" };

export function AsesmenDP({
  asesmen, an, umur, asalIgd, bisaUbah, berubah, sibuk, meta, onChange, onSimpan,
}: {
  asesmen: Asesmen;
  an: AnalisisDP;
  umur: number;
  asalIgd: boolean | null;
  bisaUbah: boolean;
  berubah: boolean;
  sibuk: boolean;
  meta: { pencatat: string; updatedAt: string } | null;
  onChange: (a: Asesmen) => void;
  onSimpan: () => void;
}) {
  const uid = useId();
  const set = (p: Partial<Asesmen>) => onChange({ ...asesmen, ...p });
  const setSkrining = (k: KunciSkrining, v: boolean) => set({ skrining: { ...asesmen.skrining, [k]: v } });
  const sk = an.skrining;

  const tenggat: { nada: Nada; teks: string } = {
    tepat: { nada: "aman" as Nada, teks: "Tepat waktu" },
    terlambat: { nada: "waspada" as Nada, teks: "Diisi > 24 jam" },
    berjalan: { nada: "info" as Nada, teks: `Sisa ${an.tenggat.sisaJam} jam` },
    lewat: { nada: "bahaya" as Nada, teks: "Lewat 24 jam" },
    "tak-diketahui": { nada: "netral" as Nada, teks: "≤ 24 jam sejak masuk" },
  }[an.tenggat.status];

  return (
    <div
      className="grid gap-3"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && bisaUbah) { e.preventDefault(); if (!sibuk) onSimpan(); }
      }}
    >
      {/* A. Skrining P3 */}
      <Bagian
        id="dp-skrining"
        judul="Skrining perencanaan pemulangan"
        ket="Bagian pengkajian awal (PP 1 butir m) — satu kriteria “Ya” berarti pasien perlu P3 lengkap"
        aksi={<Lencana nada={tenggat.nada}>Skrining · {tenggat.teks}</Lencana>}
      >
        <ul className="divide-y divide-slate-100">
          {KRITERIA_SKRINING.map((k) => {
            const v = asesmen.skrining[k.key];
            const lid = `${uid}-sk-${k.key}`;
            const sarankanUsia = k.key === "usia" && v === null;
            return (
              <li key={k.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p id={lid} className="text-sm text-slate-800">{k.label}</p>
                  <p className="text-[11px] text-slate-500">
                    {k.ket}
                    {sarankanUsia && <> · umur pasien {umur} th → <button type="button" disabled={!bisaUbah} onClick={() => setSkrining("usia", umur >= 60)} className="font-medium text-sky-700 underline underline-offset-2 hover:text-sky-900">isi otomatis</button></>}
                  </p>
                </div>
                <PilihSatu
                  labelId={lid}
                  disabled={!bisaUbah}
                  value={v === null ? "" : v ? "ya" : "tidak"}
                  onChange={(x) => setSkrining(k.key, x === "ya")}
                  opsi={[{ value: "ya", label: "Ya", nada: "waspada" }, { value: "tidak", label: "Tidak", nada: "aman" }]}
                />
              </li>
            );
          })}
        </ul>
        <div
          role="status"
          className={cn(
            "mt-3 flex items-start gap-2 rounded-lg px-3 py-2 text-xs ring-1",
            !sk.selesai ? "bg-slate-50 text-slate-600 ring-slate-200"
              : sk.perluLengkap ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-emerald-50 text-emerald-900 ring-emerald-200",
          )}
        >
          {!sk.selesai
            ? <>Nilai semua kriteria ({sk.terisi}/6).</>
            : sk.perluLengkap
              ? <><CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />{sk.positif} kriteria positif — lengkapi pendamping, kebutuhan lanjutan, dan libatkan MPP sejak awal.</>
              : <>Tidak ada kriteria positif — P3 sederhana (edukasi & instruksi pulang standar).</>}
        </div>
      </Bagian>

      {/* B. Rencana pulang */}
      <Bagian judul="Rencana pulang" ket="AKP 5 — rencana & instruksi pemulangan dicatat dan diberikan tertulis">
        <div className="grid gap-4 @2xl:grid-cols-2">
          <div className="grid content-start gap-1.5">
            <LabelIsian htmlFor={`${uid}-krs`} wajib>Perkiraan tanggal pulang</LabelIsian>
            <DatePicker id={`${uid}-krs`} value={asesmen.tanggalRencanaKRS} onChange={(v) => set({ tanggalRencanaKRS: v })} placeholder="Pilih tanggal" />
            <p className="text-[11px] text-slate-500">Perbarui bila kondisi berubah — dipakai menghitung lama rawat (LACE).</p>
          </div>
          <div className="grid content-start gap-1.5">
            <LabelIsian id={`${uid}-tr`}>Transportasi pulang</LabelIsian>
            <PilihSatu labelId={`${uid}-tr`} disabled={!bisaUbah} value={asesmen.transportasi} onChange={(v) => set({ transportasi: v })} opsi={TRANSPORTASI} />
          </div>
          <div className="grid content-start gap-1.5 @2xl:col-span-2">
            <LabelIsian id={`${uid}-tj`} wajib>Tujuan pulang</LabelIsian>
            <PilihSatu labelId={`${uid}-tj`} disabled={!bisaUbah} value={asesmen.tujuanPulang} onChange={(v) => set({ tujuanPulang: v })} opsi={TUJUAN_PULANG} />
          </div>
          <div className="grid content-start gap-1.5 @2xl:col-span-2">
            <LabelIsian htmlFor={`${uid}-pref`}>Tujuan & preferensi pasien / keluarga</LabelIsian>
            <textarea
              id={`${uid}-pref`}
              rows={2}
              disabled={!bisaUbah}
              value={asesmen.preferensi}
              onChange={(e) => set({ preferensi: e.target.value })}
              placeholder="Apa yang ingin dicapai pasien setelah pulang? Mis. bisa berjalan ke kamar mandi sendiri"
              className={cn(KELAS_INPUT, "field-sizing-content min-h-14 resize-y")}
            />
          </div>
        </div>
      </Bagian>

      {/* C. Pendamping & dukungan */}
      <Bagian
        judul="Pendamping di rumah & dukungan"
        ket={sk.perluLengkap ? "Wajib diisi — skrining positif" : "Siapa yang merawat & mendampingi setelah pulang"}
      >
        <div className="grid gap-4 @2xl:grid-cols-2">
          <div className="grid content-start gap-1.5">
            <LabelIsian htmlFor={`${uid}-cg`} wajib={sk.perluLengkap}>Nama pendamping</LabelIsian>
            <input id={`${uid}-cg`} disabled={!bisaUbah} value={asesmen.caregiverNama} onChange={(e) => set({ caregiverNama: e.target.value })} className={KELAS_INPUT} autoComplete="off" />
          </div>
          <div className="grid content-start gap-1.5">
            <LabelIsian id={`${uid}-hub`}>Hubungan</LabelIsian>
            <PilihSatu labelId={`${uid}-hub`} disabled={!bisaUbah} value={asesmen.caregiverHubungan} onChange={(v) => set({ caregiverHubungan: v })} opsi={opsiTeks(HUBUNGAN_CAREGIVER)} />
          </div>
          <div className="grid content-start gap-1.5">
            <LabelIsian id={`${uid}-kmp`}>Kemampuan merawat</LabelIsian>
            <PilihSatu labelId={`${uid}-kmp`} disabled={!bisaUbah} value={asesmen.caregiverKemampuan} onChange={(v) => set({ caregiverKemampuan: v })} opsi={KEMAMPUAN_CAREGIVER.map((v) => ({ value: v, label: v, nada: NADA_KEMAMPUAN[v] }))} />
          </div>
          <div className="grid content-start gap-1.5">
            <LabelIsian id={`${uid}-dk`}>Dukungan keluarga</LabelIsian>
            <PilihSatu labelId={`${uid}-dk`} disabled={!bisaUbah} value={asesmen.dukunganKeluarga} onChange={(v) => set({ dukunganKeluarga: v })} opsi={DUKUNGAN_KELUARGA.map((v) => ({ value: v, label: v, nada: NADA_DUKUNGAN[v] }))} />
          </div>
          <div className="grid content-start gap-1.5 @2xl:col-span-2">
            <LabelIsian id={`${uid}-po`}>Kepatuhan minum obat sebelum dirawat</LabelIsian>
            <PilihSatu labelId={`${uid}-po`} disabled={!bisaUbah} value={asesmen.kepatuhanObatSebelumnya} onChange={(v) => set({ kepatuhanObatSebelumnya: v })} opsi={KEPATUHAN_OBAT.map((v) => ({ value: v, label: v, nada: NADA_PATUH[v] }))} />
          </div>
        </div>
      </Bagian>

      <AsesmenLanjutan asesmen={asesmen} bisaUbah={bisaUbah} onChange={onChange} />

      <LaceKartu lace={asesmen.lace} an={an} asalIgd={asalIgd} bisaUbah={bisaUbah} onChange={(lace) => set({ lace })} />

      <Bagian judul="Catatan perencanaan">
        <label htmlFor={`${uid}-cat`} className="sr-only">Catatan perencanaan</label>
        <textarea
          id={`${uid}-cat`}
          rows={3}
          disabled={!bisaUbah}
          value={asesmen.catatan}
          onChange={(e) => set({ catatan: e.target.value })}
          placeholder="Kondisi rumah, akses tangga, rencana keluarga, hasil koordinasi MPP…"
          className={cn(KELAS_INPUT, "field-sizing-content min-h-20 resize-y")}
        />
      </Bagian>

      {/* Bilah simpan lengket */}
      {bisaUbah && (
        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80">
          <p className="text-xs text-slate-500" aria-live="polite">
            {berubah
              ? <span className="font-medium text-amber-800">Ada perubahan belum disimpan</span>
              : meta ? <>Tersimpan oleh {meta.pencatat} · {fmtWaktu(meta.updatedAt)}</> : "Belum pernah disimpan"}
            {an.kurang.length > 0 && <span className="text-slate-400"> · belum lengkap: {an.kurang.join(", ")}</span>}
          </p>
          <Button type="button" size="xs" disabled={sibuk || !berubah} onClick={onSimpan}>
            {sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}
            Simpan asesmen
          </Button>
        </div>
      )}
    </div>
  );
}
