"use client";

// Isian catatan pelaksanaan per jenis terapi × jenis catatan. State = string per kunci (TTV memakai
// kunci "ttv.suhu" dst. agar cocok dengan path galat Zod). `bangunData` → objek data untuk server.

import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { DatePicker } from "@/components/shared/inputs/DatePicker";
import { cn } from "@/lib/ui/utils";
import {
  ALASAN_LEPAS_INFUS, FASE_LABEL, FASE_OBSERVASI, GEJALA_LABEL, GEJALA_REAKSI, GOL_ABO, RHESUS, SKOR_VIP, TINDAKAN_REAKSI,
  TINDAKAN_REAKSI_LABEL,
  type JenisCatatan, type JenisTerapi,
} from "@/lib/terapi/katalogTerapi";
import { kantongBerikut, kondisiCairan, kondisiO2, pemberian } from "@/lib/terapi/aturanTerapi";
import type { GalatIsian } from "@/lib/schemas/terapi/terapi";
import type { TerapiDTO } from "@/lib/api/terapi/terapi";
import { IsianAlatO2, type Form } from "./IsianInstruksi";
import { CekChip, Chip, GrupChip, Isian, KELAS_ANGKA, angka } from "./terapiUi";

type Props = { id: string; f: Form; set: (k: string, v: string) => void; galat: GalatIsian };

const ALASAN_LEPAS_LABEL: Record<(typeof ALASAN_LEPAS_INFUS)[number], string> = {
  Program_Selesai: "Program selesai", Flebitis: "Flebitis", Infiltrasi: "Infiltrasi / ekstravasasi", Sumbatan: "Sumbatan",
  Dicabut_Pasien: "Tercabut / dicabut pasien", Ganti_Lokasi: "Pindah lokasi", Lainnya: "Lainnya",
};
const UKURAN_G = [14, 16, 18, 20, 22, 24, 26];
const TTV_KUNCI = ["suhu", "nadi", "sistolik", "diastolik", "rr", "spo2"] as const;

const daftar = (s: string | undefined) => (s ? s.split(",").filter(Boolean) : []);
const alih = (s: string | undefined, v: string, on: boolean) => {
  const set = new Set(daftar(s));
  if (on) set.add(v); else set.delete(v);
  return [...set].join(",");
};

/** Nilai awal isian menurut kondisi terkini terapi. */
export function awalCatatan(t: TerapiDTO, jenis: JenisCatatan): Form {
  if (t.jenis === "Cairan") {
    const k = kondisiCairan(t);
    const rate = String(k.mlPerJam ?? t.instruksi.mlPerJam);
    if (jenis === "Mulai") return { lokasi: "", ukuranG: "20", kolfKe: String(k.kolfKe ?? 1), mlPerJam: rate };
    if (jenis === "Ubah") return { aksi: "Ganti_Kolf", kolfKe: String((k.kolfKe ?? 0) + 1), mlPerJam: rate };
    if (jenis === "Observasi") return { skorVip: "", mlPerJam: rate };
    return { alasan: "", skorVip: "" };
  }
  if (t.jenis === "Oksigen") {
    const k = kondisiO2(t);
    if (jenis === "Lepas") return { spo2Udara: "" };
    return { alat: k.alat ?? "Nasal_Kanul", flow: k.flow !== null ? String(k.flow) : "2", fio2: k.fio2 !== null ? String(k.fio2) : "", spo2: "", rr: "" };
  }
  if (jenis === "Mulai") {
    return {
      kantongKe: String(kantongBerikut(t)), nomorKantong: "", golAbo: t.instruksi.golAbo, rhesus: t.instruksi.rhesus, kedaluwarsa: "",
      identitasCocok: "", kantongLayak: "", crossmatchCocok: "", pemeriksaKedua: "",
    };
  }
  if (jenis === "Observasi") {
    const ada15 = pemberian(t.catatan).episode.some((c) => c.jenis === "Observasi" && c.data.fase === "15_Menit");
    return { fase: ada15 ? "Berkala" : "15_Menit" };
  }
  if (jenis === "Reaksi") return { gejala: "", gejalaLain: "", tindakan: "Transfusi_Dihentikan,Akses_NaCl,Dokter_Diberitahu" };
  return { volumeMl: "" };
}

function ttvDari(f: Form): Record<string, number | undefined> | undefined {
  const o = Object.fromEntries(TTV_KUNCI.map((k) => [k, angka(f[`ttv.${k}`] ?? "")]));
  return Object.values(o).some((v) => v !== undefined) ? o : undefined;
}

export function bangunData(jenisTerapi: JenisTerapi, jenis: JenisCatatan, f: Form): Record<string, unknown> {
  const opt = (s: string | undefined) => (s?.trim() ? s.trim() : undefined);
  if (jenisTerapi === "Cairan") {
    if (jenis === "Mulai") return { lokasi: opt(f.lokasi), ukuranG: angka(f.ukuranG), kolfKe: angka(f.kolfKe), mlPerJam: angka(f.mlPerJam) };
    if (jenis === "Ubah") return { aksi: f.aksi, kolfKe: f.aksi === "Ganti_Kolf" ? angka(f.kolfKe) : undefined, mlPerJam: angka(f.mlPerJam) };
    if (jenis === "Observasi") return { skorVip: angka(f.skorVip), mlPerJam: angka(f.mlPerJam) };
    return { alasan: f.alasan || undefined, skorVip: angka(f.skorVip) };
  }
  if (jenisTerapi === "Oksigen") {
    if (jenis === "Lepas") return { spo2Udara: angka(f.spo2Udara) };
    return { alat: f.alat || undefined, flow: angka(f.flow), fio2: angka(f.fio2) ?? null, spo2: angka(f.spo2), rr: angka(f.rr) };
  }
  if (jenis === "Mulai") {
    return {
      kantongKe: angka(f.kantongKe), nomorKantong: opt(f.nomorKantong), golAbo: f.golAbo || undefined, rhesus: f.rhesus || undefined,
      kedaluwarsa: f.kedaluwarsa || undefined, identitasCocok: f.identitasCocok === "1" || undefined,
      kantongLayak: f.kantongLayak === "1" || undefined, crossmatchCocok: f.crossmatchCocok === "1" || undefined,
      pemeriksaKedua: opt(f.pemeriksaKedua), ttv: ttvDari(f) ?? {},
    };
  }
  if (jenis === "Observasi") return { fase: f.fase || undefined, ttv: ttvDari(f) ?? {} };
  if (jenis === "Reaksi") return { gejala: daftar(f.gejala), gejalaLain: opt(f.gejalaLain), tindakan: daftar(f.tindakan), ttv: ttvDari(f) };
  return { volumeMl: angka(f.volumeMl), ttv: ttvDari(f) ?? {} };
}

/** Lima tanda vital (+ SpO2 opsional) untuk transfusi — PMK 91/2015 / Lifeblood 2026. */
function IsianTtv({ id, f, set, galat, judul, opsional }: Props & { judul: string; opsional?: boolean }) {
  const kol: { k: (typeof TTV_KUNCI)[number]; label: string; mode: "decimal" | "numeric" }[] = [
    { k: "suhu", label: "Suhu (°C)", mode: "decimal" }, { k: "nadi", label: "Nadi (x/mnt)", mode: "numeric" },
    { k: "sistolik", label: "Sistolik", mode: "numeric" }, { k: "diastolik", label: "Diastolik", mode: "numeric" },
    { k: "rr", label: "Napas (x/mnt)", mode: "numeric" }, { k: "spo2", label: "SpO2 (%)", mode: "numeric" },
  ];
  return (
    <fieldset className="min-w-0 rounded-lg bg-slate-50/70 p-3 ring-1 ring-inset ring-slate-200">
      <legend className="sr-only">{judul}</legend>
      <p aria-hidden="true" className="mb-2 text-xs font-semibold text-slate-700">
        {judul} {opsional ? <span className="font-normal text-slate-500">(opsional)</span> : <span className="text-red-600">*</span>}
      </p>
      <div className="grid grid-cols-3 gap-2 @lg:grid-cols-6">
        {kol.map(({ k, label, mode }) => (
          <Isian key={k} id={`${id}-ttv-${k}`} label={label} galat={galat[`ttv.${k}`]} wajib={!opsional && k !== "spo2"}>
            {(a) => <Input {...a} inputMode={mode} value={f[`ttv.${k}`] ?? ""} onChange={(e) => set(`ttv.${k}`, e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
        ))}
      </div>
    </fieldset>
  );
}

export function IsianCatatan({ t, jenis, ...p }: Props & { t: TerapiDTO; jenis: JenisCatatan }) {
  const { id, f, set, galat } = p;

  if (t.jenis === "Cairan") {
    if (jenis === "Mulai") {
      return (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 @md:grid-cols-[minmax(0,1fr)_7rem_7rem]">
            <Isian id={`${id}-lokasi`} label="Lokasi kanula" wajib galat={galat.lokasi} petunjuk="Mis. vena sefalika lengan kiri">
              {(a) => <Input {...a} value={f.lokasi} onChange={(e) => set("lokasi", e.target.value)} maxLength={120} className="h-8 text-sm" />}
            </Isian>
            <Isian id={`${id}-kolf`} label="Kolf ke" wajib galat={galat.kolfKe}>
              {(a) => <Input {...a} inputMode="numeric" value={f.kolfKe} onChange={(e) => set("kolfKe", e.target.value)} className={KELAS_ANGKA} />}
            </Isian>
            <Isian id={`${id}-rate`} label="ml/jam" wajib galat={galat.mlPerJam}>
              {(a) => <Input {...a} inputMode="decimal" value={f.mlPerJam} onChange={(e) => set("mlPerJam", e.target.value)} className={KELAS_ANGKA} />}
            </Isian>
          </div>
          <GrupChip legend="Ukuran kanula (G)" wajib galat={galat.ukuranG}>
            <RadioGroup value={f.ukuranG} onValueChange={(v) => set("ukuranG", v)} className="flex flex-wrap gap-1.5">
              {UKURAN_G.map((g) => <Chip key={g} value={String(g)}>{g} G</Chip>)}
            </RadioGroup>
          </GrupChip>
        </div>
      );
    }
    if (jenis === "Ubah") {
      return (
        <div className="flex flex-col gap-4">
          <GrupChip legend="Perubahan" wajib>
            <RadioGroup value={f.aksi} onValueChange={(v) => set("aksi", v)} className="flex flex-wrap gap-1.5">
              <Chip value="Ganti_Kolf">Ganti kolf</Chip>
              <Chip value="Ubah_Kecepatan">Ubah kecepatan</Chip>
            </RadioGroup>
          </GrupChip>
          <div className="grid grid-cols-2 gap-3">
            {f.aksi === "Ganti_Kolf" && (
              <Isian id={`${id}-kolf`} label="Kolf ke" wajib galat={galat.kolfKe}>
                {(a) => <Input {...a} inputMode="numeric" value={f.kolfKe} onChange={(e) => set("kolfKe", e.target.value)} className={KELAS_ANGKA} />}
              </Isian>
            )}
            <Isian id={`${id}-rate`} label="Kecepatan (ml/jam)" wajib galat={galat.mlPerJam} petunjuk="Perubahan di luar instruksi butuh instruksi dokter">
              {(a) => <Input {...a} inputMode="decimal" value={f.mlPerJam} onChange={(e) => set("mlPerJam", e.target.value)} className={KELAS_ANGKA} />}
            </Isian>
          </div>
        </div>
      );
    }
    const vip = SKOR_VIP.find((v) => String(v.skor) === f.skorVip);
    return (
      <div className="flex flex-col gap-4">
        {jenis === "Lepas" && (
          <GrupChip legend="Alasan lepas" wajib galat={galat.alasan}>
            <RadioGroup value={f.alasan} onValueChange={(v) => set("alasan", v)} className="flex flex-wrap gap-1.5">
              {ALASAN_LEPAS_INFUS.map((a) => <Chip key={a} value={a}>{ALASAN_LEPAS_LABEL[a]}</Chip>)}
            </RadioGroup>
          </GrupChip>
        )}
        <GrupChip legend="Skor VIP lokasi kanula" wajib={jenis === "Observasi"} galat={galat.skorVip}>
          <RadioGroup value={f.skorVip} onValueChange={(v) => set("skorVip", v)} className="grid gap-1.5 @md:grid-cols-2">
            {SKOR_VIP.map((v) => (
              <Chip key={v.skor} value={String(v.skor)}>
                <span className={cn("grid size-4 place-items-center rounded-sm text-[10px] font-bold tabular-nums", v.skor >= 2 ? "bg-red-100 text-red-800" : v.skor === 1 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800")}>
                  {v.skor}
                </span>
                <span className="truncate">{v.tanda}</span>
              </Chip>
            ))}
          </RadioGroup>
        </GrupChip>
        {vip && (
          <p role="status" className={cn("rounded-lg px-3 py-2 text-xs font-medium ring-1 ring-inset", vip.skor >= 2 ? "bg-red-50 text-red-800 ring-red-200" : "bg-slate-50 text-slate-700 ring-slate-200")}>
            Tindakan: {vip.tindakan}
          </p>
        )}
        {jenis === "Observasi" && (
          <Isian id={`${id}-rate`} label="Kecepatan berjalan (ml/jam)" galat={galat.mlPerJam} className="max-w-48">
            {(a) => <Input {...a} inputMode="decimal" value={f.mlPerJam} onChange={(e) => set("mlPerJam", e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
        )}
      </div>
    );
  }

  if (t.jenis === "Oksigen") {
    if (jenis === "Lepas") {
      return (
        <Isian id={`${id}-udara`} label="SpO2 di udara ruang (%)" wajib galat={galat.spo2Udara} className="max-w-56"
          petunjuk="BTS 2017: hentikan bila SpO2 di udara ruang tetap dalam/di atas target — rentang target tetap tercatat">
          {(a) => <Input {...a} inputMode="numeric" value={f.spo2Udara} onChange={(e) => set("spo2Udara", e.target.value)} className={KELAS_ANGKA} />}
        </Isian>
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <IsianAlatO2 {...p} />
        <div className="grid grid-cols-2 gap-3">
          <Isian id={`${id}-spo2`} label="SpO2 (%)" wajib galat={galat.spo2}>
            {(a) => <Input {...a} inputMode="numeric" value={f.spo2} onChange={(e) => set("spo2", e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
          <Isian id={`${id}-rr`} label="Napas (x/mnt)" galat={galat.rr}>
            {(a) => <Input {...a} inputMode="numeric" value={f.rr} onChange={(e) => set("rr", e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
        </div>
      </div>
    );
  }

  // ── Transfusi ──
  if (jenis === "Mulai") {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 @md:grid-cols-[6rem_minmax(0,1fr)_minmax(0,11rem)]">
          <Isian id={`${id}-ke`} label="Kantong ke" wajib galat={galat.kantongKe}>
            {(a) => <Input {...a} inputMode="numeric" value={f.kantongKe} onChange={(e) => set("kantongKe", e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
          <Isian id={`${id}-no`} label="Nomor kantong" wajib galat={galat.nomorKantong}>
            {(a) => <Input {...a} value={f.nomorKantong} onChange={(e) => set("nomorKantong", e.target.value)} maxLength={60} autoComplete="off" spellCheck={false} className="h-8 text-sm tabular-nums" />}
          </Isian>
          <Isian id={`${id}-ed`} label="Kedaluwarsa" wajib galat={galat.kedaluwarsa}>
            {(a) => <DatePicker id={a.id} value={f.kedaluwarsa} onChange={(v) => set("kedaluwarsa", v)} invalid={!!a["aria-invalid"]} ariaDescribedBy={a["aria-describedby"]} />}
          </Isian>
        </div>
        <div className="grid gap-4 @md:grid-cols-2">
          <GrupChip legend="Golongan kantong" wajib galat={galat.golAbo}>
            <RadioGroup value={f.golAbo} onValueChange={(v) => set("golAbo", v)} className="flex flex-wrap gap-1.5">
              {GOL_ABO.map((g) => <Chip key={g} value={g}>{g}</Chip>)}
            </RadioGroup>
          </GrupChip>
          <GrupChip legend="Rhesus kantong" wajib galat={galat.rhesus}>
            <RadioGroup value={f.rhesus} onValueChange={(v) => set("rhesus", v)} className="flex flex-wrap gap-1.5">
              {RHESUS.map((r) => <Chip key={r} value={r}>{r === "Positif" ? "Rh+" : "Rh−"}</Chip>)}
            </RadioGroup>
          </GrupChip>
        </div>
        <GrupChip legend="Cek ganda di samping pasien" wajib galat={galat.identitasCocok ?? galat.kantongLayak ?? galat.crossmatchCocok}
          petunjuk="Dua petugas memeriksa bersama, tanpa terputus, tepat sebelum kantong dipasang.">
          <div className="flex flex-wrap gap-1.5">
            <CekChip checked={f.identitasCocok === "1"} invalid={!!galat.identitasCocok} onChange={(v) => set("identitasCocok", v ? "1" : "")}>Identitas pasien = label kantong</CekChip>
            <CekChip checked={f.kantongLayak === "1"} invalid={!!galat.kantongLayak} onChange={(v) => set("kantongLayak", v ? "1" : "")}>Kantong utuh, tanpa bekuan/hemolisis</CekChip>
            <CekChip checked={f.crossmatchCocok === "1"} invalid={!!galat.crossmatchCocok} onChange={(v) => set("crossmatchCocok", v ? "1" : "")}>Uji silang kompatibel</CekChip>
          </div>
        </GrupChip>
        <Isian id={`${id}-kedua`} label="Petugas pemeriksa kedua" wajib galat={galat.pemeriksaKedua}>
          {(a) => <Input {...a} value={f.pemeriksaKedua} onChange={(e) => set("pemeriksaKedua", e.target.value)} maxLength={120} autoComplete="off" className="h-8 text-sm" />}
        </Isian>
        <IsianTtv {...p} judul="TTV pra-transfusi (≤ 60 menit sebelum)" />
      </div>
    );
  }
  if (jenis === "Observasi") {
    return (
      <div className="flex flex-col gap-4">
        <GrupChip legend="Fase pengamatan" wajib galat={galat.fase}>
          <RadioGroup value={f.fase} onValueChange={(v) => set("fase", v)} className="flex flex-wrap gap-1.5">
            {FASE_OBSERVASI.map((x) => <Chip key={x} value={x}>{FASE_LABEL[x]}</Chip>)}
          </RadioGroup>
        </GrupChip>
        <IsianTtv {...p} judul="Tanda vital" />
      </div>
    );
  }
  if (jenis === "Reaksi") {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800 ring-1 ring-inset ring-red-200">
          Hentikan transfusi segera, pertahankan akses dengan NaCl 0,9%, beri tahu dokter, kirim kantong + set ke BDRS. Kantong ini dicatat berhenti.
        </p>
        <GrupChip legend="Gejala" wajib galat={galat.gejala}>
          <div className="flex flex-wrap gap-1.5">
            {GEJALA_REAKSI.map((g) => (
              <CekChip key={g} checked={daftar(f.gejala).includes(g)} invalid={!!galat.gejala} onChange={(on) => set("gejala", alih(f.gejala, g, on))}>{GEJALA_LABEL[g]}</CekChip>
            ))}
          </div>
        </GrupChip>
        {daftar(f.gejala).includes("Lainnya") && (
          <Isian id={`${id}-lain`} label="Gejala lain" wajib galat={galat.gejalaLain}>
            {(a) => <Input {...a} value={f.gejalaLain} onChange={(e) => set("gejalaLain", e.target.value)} maxLength={200} className="h-8 text-sm" />}
          </Isian>
        )}
        <GrupChip legend="Tindakan yang sudah dilakukan" galat={galat.tindakan}>
          <div className="flex flex-wrap gap-1.5">
            {TINDAKAN_REAKSI.map((x) => (
              <CekChip key={x} checked={daftar(f.tindakan).includes(x)} invalid={!!galat.tindakan} onChange={(on) => set("tindakan", alih(f.tindakan, x, on))}>{TINDAKAN_REAKSI_LABEL[x]}</CekChip>
            ))}
          </div>
        </GrupChip>
        <IsianTtv {...p} judul="Tanda vital saat reaksi" opsional />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Isian id={`${id}-vol`} label="Volume masuk (ml)" galat={galat.volumeMl} className="max-w-48">
        {(a) => <Input {...a} inputMode="numeric" value={f.volumeMl} onChange={(e) => set("volumeMl", e.target.value)} className={KELAS_ANGKA} />}
      </Isian>
      <IsianTtv {...p} judul="TTV akhir kantong" />
    </div>
  );
}
