"use client";

// Isian instruksi per jenis terapi. State = string per isian (angka diketik, koma boleh); `bangun*`
// mengubahnya ke objek instruksi lalu divalidasi skema Zod yang SAMA dengan server (parseInstruksi).

import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import {
  AKSES_VASKULAR, ALAT_O2, ALAT_O2_INFO, CAIRAN, CAIRAN_INFO, CARA_ALIR, GOL_ABO, KOMPONEN_DARAH, KOMPONEN_INFO, RHESUS,
  TARGET_SPO2, TARGET_SPO2_INFO, TUJUAN_CAIRAN, VENTURI, menitHabis, tetesPerMenit,
  type AlatO2, type CaraAlir,
} from "@/lib/terapi/katalogTerapi";
import type { GalatIsian } from "@/lib/schemas/terapi/terapi";
import { Chip, GrupChip, Isian, KELAS_ANGKA, angka, fmtDurasi } from "./terapiUi";

export type Form = Record<string, string>;
type Props = { id: string; f: Form; set: (k: string, v: string) => void; galat: GalatIsian };

const TUJUAN_KET: Record<(typeof TUJUAN_CAIRAN)[number], string> = {
  Resusitasi: "Syok / hipovolemia — bolus lalu nilai ulang",
  Rumatan: "Kebutuhan harian cairan & elektrolit",
  Penggantian: "Defisit atau kehilangan yang berlanjut",
  Redistribusi: "Gangguan distribusi (edema, sepsis, gagal organ)",
};

const ALIR_LABEL: Record<CaraAlir, string> = { Pompa: "Pompa infus", Makro: "Gravitasi makro (20 tts/ml)", Mikro: "Gravitasi mikro (60 tts/ml)" };
const AKSES_LABEL: Record<(typeof AKSES_VASKULAR)[number], string> = { Perifer: "Kanula perifer", CVC: "CVC", PICC: "PICC", Intraoseus: "Intraoseus" };

export const AWAL: Record<"Cairan" | "Oksigen" | "Transfusi", Form> = {
  Cairan: { tujuan: "", cairan: "", cairanLain: "", volumeMl: "500", jumlahKolf: "1", mlPerJam: "", alir: "Makro", akses: "Perifer", aditif: "" },
  Oksigen: { target: "94-98", targetMin: "", targetMax: "", alat: "Nasal_Kanul", flow: "2", fio2: "", titrasi: "" },
  Transfusi: { komponen: "", golAbo: "", rhesus: "Positif", jumlahKantong: "1", menitPerKantong: "", labPra: "", premedikasi: "" },
};

const opt = (s: string) => (s.trim() ? s.trim() : undefined);

export function bangunInstruksi(jenis: "Cairan" | "Oksigen" | "Transfusi", f: Form): Record<string, unknown> {
  if (jenis === "Cairan") {
    return {
      tujuan: f.tujuan || undefined, cairan: f.cairan || undefined, cairanLain: opt(f.cairanLain),
      volumeMl: angka(f.volumeMl), jumlahKolf: angka(f.jumlahKolf), mlPerJam: angka(f.mlPerJam),
      alir: f.alir || undefined, akses: f.akses || undefined, aditif: opt(f.aditif),
    };
  }
  if (jenis === "Oksigen") {
    return {
      target: f.target || undefined, targetMin: angka(f.targetMin), targetMax: angka(f.targetMax),
      alat: f.alat || undefined, flow: angka(f.flow), fio2: angka(f.fio2) ?? null, titrasi: opt(f.titrasi),
    };
  }
  return {
    komponen: f.komponen || undefined, golAbo: f.golAbo || undefined, rhesus: f.rhesus || undefined,
    jumlahKantong: angka(f.jumlahKantong), menitPerKantong: angka(f.menitPerKantong), labPra: opt(f.labPra), premedikasi: opt(f.premedikasi),
  };
}

export function IsianCairan({ id, f, set, galat }: Props) {
  const ml = angka(f.mlPerJam);
  const vol = angka(f.volumeMl);
  const tpm = ml ? tetesPerMenit(ml, f.alir as CaraAlir) : null;
  const habis = ml && vol ? menitHabis(vol, ml) : null;
  return (
    <div className="flex flex-col gap-4">
      <GrupChip legend="Tujuan (NICE 5R)" wajib galat={galat.tujuan} petunjuk={f.tujuan ? TUJUAN_KET[f.tujuan as keyof typeof TUJUAN_KET] : "Reasesmen dicatat lewat pemantauan"}>
        <RadioGroup value={f.tujuan} onValueChange={(v) => set("tujuan", v)} className="flex flex-wrap gap-1.5">
          {TUJUAN_CAIRAN.map((t) => <Chip key={t} value={t}>{t}</Chip>)}
        </RadioGroup>
      </GrupChip>
      <GrupChip legend="Jenis cairan" wajib galat={galat.cairan}>
        <RadioGroup value={f.cairan} onValueChange={(v) => set("cairan", v)} className="flex flex-wrap gap-1.5">
          {CAIRAN.map((c) => <Chip key={c} value={c}>{CAIRAN_INFO[c].label}</Chip>)}
        </RadioGroup>
      </GrupChip>
      {f.cairan === "Lainnya" && (
        <Isian id={`${id}-lain`} label="Nama cairan" wajib galat={galat.cairanLain}>
          {(a) => <Input {...a} value={f.cairanLain} onChange={(e) => set("cairanLain", e.target.value)} maxLength={120} className="h-8 text-sm" />}
        </Isian>
      )}
      <div className="grid grid-cols-2 gap-3 @lg:grid-cols-3">
        <Isian id={`${id}-vol`} label="Volume per kolf (ml)" wajib galat={galat.volumeMl}>
          {(a) => <Input {...a} inputMode="numeric" value={f.volumeMl} onChange={(e) => set("volumeMl", e.target.value)} className={KELAS_ANGKA} />}
        </Isian>
        <Isian id={`${id}-kolf`} label="Jumlah kolf" wajib galat={galat.jumlahKolf}>
          {(a) => <Input {...a} inputMode="numeric" value={f.jumlahKolf} onChange={(e) => set("jumlahKolf", e.target.value)} className={KELAS_ANGKA} />}
        </Isian>
        <Isian
          id={`${id}-rate`} label="Kecepatan (ml/jam)" wajib galat={galat.mlPerJam} className="col-span-2 @lg:col-span-1"
          petunjuk={ml ? [tpm !== null ? `≈ ${tpm} tts/mnt` : "Diatur di pompa", habis ? `1 kolf ± ${fmtDurasi(habis)}` : null].filter(Boolean).join(" · ") : "Tetes/menit dihitung otomatis"}
        >
          {(a) => <Input {...a} inputMode="decimal" value={f.mlPerJam} onChange={(e) => set("mlPerJam", e.target.value)} className={KELAS_ANGKA} />}
        </Isian>
      </div>
      <GrupChip legend="Cara alir" wajib galat={galat.alir}>
        <RadioGroup value={f.alir} onValueChange={(v) => set("alir", v)} className="flex flex-wrap gap-1.5">
          {CARA_ALIR.map((c) => <Chip key={c} value={c}>{ALIR_LABEL[c]}</Chip>)}
        </RadioGroup>
      </GrupChip>
      <GrupChip legend="Akses vaskular" wajib galat={galat.akses}>
        <RadioGroup value={f.akses} onValueChange={(v) => set("akses", v)} className="flex flex-wrap gap-1.5">
          {AKSES_VASKULAR.map((c) => <Chip key={c} value={c}>{AKSES_LABEL[c]}</Chip>)}
        </RadioGroup>
      </GrupChip>
      <Isian id={`${id}-aditif`} label="Aditif dari farmasi" petunjuk="Mis. KCl dalam kolf siap pakai — kalium tidak dicampur sendiri di ruangan (NICE CG174)." galat={galat.aditif}>
        {(a) => <Input {...a} value={f.aditif} onChange={(e) => set("aditif", e.target.value)} maxLength={200} className="h-8 text-sm" />}
      </Isian>
    </div>
  );
}

export function IsianOksigen({ id, f, set, galat }: Props) {
  const alat = f.alat as AlatO2;
  const info = ALAT_O2_INFO[alat];
  return (
    <div className="flex flex-col gap-4">
      <GrupChip legend="Target SpO2" wajib galat={galat.target} petunjuk={f.target !== "Lainnya" && f.target ? TARGET_SPO2_INFO[f.target as "94-98"].ket : "Isi batas bawah & atas"}>
        <RadioGroup value={f.target} onValueChange={(v) => set("target", v)} className="flex flex-wrap gap-1.5">
          {TARGET_SPO2.map((t) => <Chip key={t} value={t}>{t === "Lainnya" ? "Rentang lain" : TARGET_SPO2_INFO[t].label}</Chip>)}
        </RadioGroup>
      </GrupChip>
      {f.target === "Lainnya" && (
        <div className="grid grid-cols-2 gap-3">
          <Isian id={`${id}-tmin`} label="Batas bawah (%)" wajib galat={galat.targetMin}>
            {(a) => <Input {...a} inputMode="numeric" value={f.targetMin} onChange={(e) => set("targetMin", e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
          <Isian id={`${id}-tmax`} label="Batas atas (%)" wajib galat={galat.targetMax}>
            {(a) => <Input {...a} inputMode="numeric" value={f.targetMax} onChange={(e) => set("targetMax", e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
        </div>
      )}
      <IsianAlatO2 id={id} f={f} set={set} galat={galat} />
      <Isian id={`${id}-titrasi`} label="Instruksi titrasi" petunjuk={`Mis. "naikkan/turunkan bertahap sesuai target; lapor bila butuh > ${info?.max ?? 6} L/mnt"`} galat={galat.titrasi}>
        {(a) => <Input {...a} value={f.titrasi} onChange={(e) => set("titrasi", e.target.value)} maxLength={300} className="h-8 text-sm" />}
      </Isian>
    </div>
  );
}

/** Alat + aliran + FiO2 — dipakai instruksi & catatan oksigen. Venturi: pilih FiO2 → aliran minimal terisi. */
export function IsianAlatO2({ id, f, set, galat }: Props) {
  const alat = f.alat as AlatO2;
  const info = ALAT_O2_INFO[alat];
  const gantiAlat = (v: string) => {
    set("alat", v);
    set("fio2", "");
    const i = ALAT_O2_INFO[v as AlatO2];
    const flow = angka(f.flow);
    if (i && (flow === undefined || flow < i.min || flow > i.max)) set("flow", String(i.min === 0.5 ? 2 : i.min));
  };
  return (
    <>
      <GrupChip legend="Alat" wajib galat={galat.alat} petunjuk={info ? `Lazim ${info.lazim}` : undefined}>
        <RadioGroup value={f.alat} onValueChange={gantiAlat} className="flex flex-wrap gap-1.5">
          {ALAT_O2.map((a) => <Chip key={a} value={a}>{ALAT_O2_INFO[a].label}</Chip>)}
        </RadioGroup>
      </GrupChip>
      {info?.fio2 === "tetap" && (
        <GrupChip legend="Adaptor Venturi (FiO2)" wajib galat={galat.fio2}>
          <RadioGroup
            value={f.fio2}
            onValueChange={(v) => { set("fio2", v); const x = VENTURI.find((y) => String(y.fio2) === v); if (x) set("flow", String(x.flow)); }}
            className="flex flex-wrap gap-1.5"
          >
            {VENTURI.map((v) => <Chip key={v.fio2} value={String(v.fio2)}>{v.fio2}% · {v.flow} L</Chip>)}
          </RadioGroup>
        </GrupChip>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Isian id={`${id}-flow`} label="Aliran (L/mnt)" wajib galat={galat.flow} petunjuk={info ? `${info.min}–${info.max} L/mnt` : undefined}>
          {(a) => <Input {...a} inputMode="decimal" value={f.flow} onChange={(e) => set("flow", e.target.value)} className={KELAS_ANGKA} />}
        </Isian>
        {info?.fio2 === "atur" && (
          <Isian id={`${id}-fio2`} label="FiO2 (%)" wajib galat={galat.fio2} petunjuk="21–100%">
            {(a) => <Input {...a} inputMode="numeric" value={f.fio2} onChange={(e) => set("fio2", e.target.value)} className={KELAS_ANGKA} />}
          </Isian>
        )}
      </div>
    </>
  );
}

export function IsianTransfusi({ id, f, set, galat }: Props) {
  const k = f.komponen as keyof typeof KOMPONEN_INFO;
  return (
    <div className="flex flex-col gap-4">
      <GrupChip legend="Komponen darah" wajib galat={galat.komponen} petunjuk={KOMPONEN_INFO[k] ? `${KOMPONEN_INFO[k].label} — lazim ${KOMPONEN_INFO[k].lazim}` : undefined}>
        <RadioGroup value={f.komponen} onValueChange={(v) => set("komponen", v)} className="flex flex-wrap gap-1.5">
          {KOMPONEN_DARAH.map((c) => <Chip key={c} value={c} title={KOMPONEN_INFO[c].label}>{KOMPONEN_INFO[c].singkat}</Chip>)}
        </RadioGroup>
      </GrupChip>
      <div className="grid gap-4 @md:grid-cols-2">
        <GrupChip legend="Golongan darah pasien" wajib galat={galat.golAbo}>
          <RadioGroup value={f.golAbo} onValueChange={(v) => set("golAbo", v)} className="flex flex-wrap gap-1.5">
            {GOL_ABO.map((g) => <Chip key={g} value={g}>{g}</Chip>)}
          </RadioGroup>
        </GrupChip>
        <GrupChip legend="Rhesus" wajib galat={galat.rhesus}>
          <RadioGroup value={f.rhesus} onValueChange={(v) => set("rhesus", v)} className="flex flex-wrap gap-1.5">
            {RHESUS.map((r) => <Chip key={r} value={r}>{r === "Positif" ? "Rh positif" : "Rh negatif"}</Chip>)}
          </RadioGroup>
        </GrupChip>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Isian id={`${id}-jml`} label="Jumlah kantong" wajib galat={galat.jumlahKantong}>
          {(a) => <Input {...a} inputMode="numeric" value={f.jumlahKantong} onChange={(e) => set("jumlahKantong", e.target.value)} className={KELAS_ANGKA} />}
        </Isian>
        <Isian id={`${id}-menit`} label="Lama per kantong (menit)" wajib galat={galat.menitPerKantong} petunjuk="Maks. 240 menit (4 jam)">
          {(a) => <Input {...a} inputMode="numeric" value={f.menitPerKantong} onChange={(e) => set("menitPerKantong", e.target.value)} className={KELAS_ANGKA} />}
        </Isian>
      </div>
      <Isian id={`${id}-lab`} label="Hasil lab pra-transfusi" petunjuk="Mis. Hb 6,2 g/dL · trombosit 18.000/µL" galat={galat.labPra}>
        {(a) => <Input {...a} value={f.labPra} onChange={(e) => set("labPra", e.target.value)} maxLength={200} className="h-8 text-sm" />}
      </Isian>
      <Isian id={`${id}-premed`} label="Premedikasi" petunjuk="Bila ada — obatnya tetap diresepkan lewat tab Resep" galat={galat.premedikasi}>
        {(a) => <Input {...a} value={f.premedikasi} onChange={(e) => set("premedikasi", e.target.value)} maxLength={200} className="h-8 text-sm" />}
      </Isian>
    </div>
  );
}
