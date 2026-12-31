import { Baby, Brain, ClipboardList, Droplets, FlaskConical, HeartPulse, LogIn, LogOut, Wind, type LucideIcon } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { Badge } from "@/components/ui/badge";
import type { Usulan } from "@/lib/intensif/kriteria/batas";
import { LABEL_KELOMPOK, type Arah, type KelompokKriteria } from "@/lib/intensif/kriteria/kriteria";
import type { Butir } from "@/lib/intensif/kriteria/penilaian";
import type { StatusKriteria } from "@/lib/schemas/master/kriteriaIntensif";
import { waktuSingkat } from "@/lib/time/localTime";

const IKON_KELOMPOK: Record<KelompokKriteria, LucideIcon> = {
  Napas: Wind,
  Sirkulasi: HeartPulse,
  Saraf: Brain,
  Ginjal: Droplets,
  Metabolik: FlaskConical,
  Kelahiran: Baby,
  Umum: ClipboardList,
};

export const TAMPILAN_ARAH = {
  Masuk: { ikon: LogIn, judul: "Kriteria masuk", petak: "bg-sky-100 text-sky-700", nada: "sky" },
  Keluar: { ikon: LogOut, judul: "Kriteria keluar", petak: "bg-emerald-100 text-emerald-700", nada: "emerald" },
} as const satisfies Record<Arah, { ikon: LucideIcon; judul: string; petak: string; nada: string }>;

export function JudulKelompok({ id, kelompok }: { id?: string; kelompok: KelompokKriteria }) {
  const Ikon = IKON_KELOMPOK[kelompok];
  return (
    <h4 id={id} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
      <Ikon aria-hidden="true" className="size-3.5 text-slate-500" />
      {LABEL_KELOMPOK[kelompok]}
    </h4>
  );
}

const NADA_STATUS = { Draf: "amber", Berlaku: "emerald", Digantikan: "slate" } as const;

export function LencanaKriteria({ status, versi }: { status: StatusKriteria; versi: number | null }) {
  return (
    <BadgeNada tone={NADA_STATUS[status]} titik>
      {status}{versi !== null && ` · versi ${versi}`}
    </BadgeNada>
  );
}

export function LencanaBatas({ batas }: { batas: string | null }) {
  return batas
    ? <Badge className="bg-teal-50 text-left whitespace-normal text-teal-900 tabular-nums">{batas}</Badge>
    : <Badge className="bg-slate-100 text-slate-700">Dinilai petugas</Badge>;
}

const USULAN: Record<Usulan, { nada: "emerald" | "slate" | "amber"; teks: string }> = {
  terpenuhi: { nada: "emerald", teks: "Sesuai data" },
  tidak: { nada: "slate", teks: "Tidak sesuai data" },
  lama: { nada: "amber", teks: "Data lebih dari 24 jam" },
  "tak-terbaca": { nada: "amber", teks: "Tidak bisa dibandingkan" },
  "tanpa-data": { nada: "amber", teks: "Belum ada data" },
};

export function NilaiButir({ id, butir: { batas, data, usulan } }: { id?: string; butir: Pick<Butir, "batas" | "data" | "usulan"> }) {
  return (
    <span id={id} className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
      {batas ? <LencanaBatas batas={batas} /> : <span className="text-[11px] text-muted-foreground">Dinilai petugas</span>}
      {usulan && <BadgeNada tone={USULAN[usulan].nada}>{USULAN[usulan].teks}</BadgeNada>}
      {data && (
        <span className="text-[11px] text-slate-600 tabular-nums">
          <span className="font-medium text-slate-900">{data.teks}</span>, {data.asal}{data.waktu && `, ${waktuSingkat(data.waktu)}`}
        </span>
      )}
    </span>
  );
}
