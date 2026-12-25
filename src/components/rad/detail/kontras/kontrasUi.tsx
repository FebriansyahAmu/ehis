"use client";

// Potongan bersama tab Alergi Kontras: kartu bagian, pilihan chip (satu = RadioGroup, banyak = aria-pressed),
// pesan galat, lencana reaksi, dan pengirim yang memegang status sibuk + galat.

import { useState, type ReactNode } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { AlertTriangle, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { getKontras } from "@/lib/api/rad/kontras";
import { perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import { LABEL_DERAJAT, LABEL_JENIS, type Derajat, type JenisReaksi } from "@/lib/radiologi/kontras/katalogKontras";
import type { KontrasDTO } from "@/lib/schemas/rad/kontras";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";

export const LABEL = "mb-1 block text-xs font-medium text-slate-800";
export const ISIAN = "h-8 bg-white text-xs tabular-nums md:text-xs";

/** Fokus ke isian ber-id ini; untuk grup, ke tombol pertamanya. */
export function fokus(id: string) {
  const el = document.getElementById(id);
  const sasaran = el?.matches("button,input,textarea") ? el : el?.querySelector<HTMLElement>("[role=radio],button,input,textarea");
  sasaran?.focus();
}

/** Kirim ke server: hasil sukses = data kontras terbaru, galat ditampilkan pemanggil. */
export function useKirim(orderId: string, onData: (d: KontrasDTO) => void) {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  async function kirim(tugas: () => Promise<KontrasDTO>, judul: string, ket?: string): Promise<boolean> {
    if (sibuk) return false;
    setSibuk(true);
    setGalat(null);
    try {
      onData(await tugas());
      toast.success(judul, ket);
      return true;
    } catch (e) {
      setGalat(pesanKirim(e));
      if (perluMuatUlang(e)) await getKontras(orderId).then(onData, () => undefined);
      return false;
    } finally {
      setSibuk(false);
    }
  }
  return { sibuk, galat, setGalat, kirim };
}

export function Bagian({ judul, ket, aksi, children }: { judul: string; ket?: ReactNode; aksi?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={judul} className="min-w-0 rounded-xl bg-white p-3.5 shadow-xs ring-1 ring-slate-200">
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold text-slate-900">{judul}</h3>
          {ket && <p className="mt-0.5 text-[11px] text-muted-foreground">{ket}</p>}
        </div>
        {aksi}
      </div>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

export function Galat({ id, children }: { id: string; children: ReactNode }) {
  return <p id={id} className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-700"><AlertTriangle aria-hidden="true" className="size-3 shrink-0" />{children}</p>;
}

export function GalatKirim({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 ring-1 ring-rose-200 ring-inset">
      <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />{children}
    </p>
  );
}

export interface OpsiChip<T extends string> { v: T; label: string; tanda?: { teks: string; nada: "baik" | "awas" } }

const CHIP = "inline-flex min-h-7 items-center gap-1.5 rounded-md bg-white px-2 py-1 text-left text-[11px] font-medium text-slate-700 ring-1 ring-inset transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";

/** Pilihan tunggal, semua opsi terlihat (fieldset + legend). */
export function PilihSatu<T extends string>({ id, legenda, ket, opsi, nilai, onUbah, galat, sebaris = false }: {
  id: string;
  legenda: string;
  ket?: string;
  opsi: readonly OpsiChip<T>[];
  nilai: T | "";
  onUbah: (v: T) => void;
  galat?: string | null;
  /** Legenda di kiri, pilihan di kanan bila ruangnya cukup (daftar pertanyaan). */
  sebaris?: boolean;
}) {
  const uraian = [ket && `${id}-ket`, galat && `${id}-g`].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset id={id} className={cn("relative min-w-0", sebaris && "@md:grid @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @md:items-center @md:gap-x-4")}>
      <legend className="sr-only">{legenda}</legend>
      <div className="min-w-0">
        <p aria-hidden="true" className={cn(LABEL, sebaris && "@md:mb-0")}>{legenda}</p>
        {ket && <p id={`${id}-ket`} className={cn("-mt-0.5 mb-1 text-[11px] text-muted-foreground", sebaris && "@md:mt-0 @md:mb-0")}>{ket}</p>}
      </div>
      <div className="min-w-0">
        <RadioGroupPrimitive.Root value={nilai} onValueChange={(v) => onUbah(v as T)} aria-label={legenda} aria-describedby={uraian} aria-invalid={galat ? true : undefined} className="relative flex flex-wrap gap-1">
          {opsi.map((o) => (
            <RadioGroupPrimitive.Item
              key={o.v}
              value={o.v}
              className={cn(CHIP, SENTUH, galat ? "ring-rose-400" : "ring-slate-200", "data-[state=checked]:bg-teal-50 data-[state=checked]:text-teal-900 data-[state=checked]:ring-2 data-[state=checked]:ring-teal-700")}
            >
              {o.label}{o.tanda && <Tanda {...o.tanda} />}
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroupPrimitive.Root>
        {galat && <Galat id={`${id}-g`}>{galat}</Galat>}
      </div>
    </fieldset>
  );
}

function Tanda({ teks, nada }: { teks: string; nada: "baik" | "awas" }) {
  return <span className={cn("rounded px-1 text-[10px] font-semibold", nada === "baik" ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900")}>{teks}</span>;
}

/** Pilihan banyak: tombol dengan aria-pressed, tercentang bila dipilih. */
export function PilihBanyak<T extends string>({ label, opsi, nilai, onUbah }: {
  label: string; opsi: readonly OpsiChip<T>[]; nilai: readonly T[]; onUbah: (v: T[]) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {opsi.map((o) => {
        const aktif = nilai.includes(o.v);
        return (
          <button
            key={o.v}
            type="button"
            aria-pressed={aktif}
            onClick={() => onUbah(aktif ? nilai.filter((x) => x !== o.v) : [...nilai, o.v])}
            className={cn(CHIP, SENTUH, aktif ? "bg-teal-50 text-teal-900 ring-2 ring-teal-700 hover:bg-teal-50" : "ring-slate-200")}
          >
            {aktif && <Check aria-hidden="true" className="size-3 shrink-0" />}{o.label}{o.tanda && <Tanda {...o.tanda} />}
          </button>
        );
      })}
    </div>
  );
}

const NADA_DERAJAT: Record<Derajat, string> = {
  Ringan: "bg-sky-50 text-sky-900 ring-sky-200",
  Sedang: "bg-amber-50 text-amber-900 ring-amber-300",
  Berat: "bg-rose-600 text-white ring-rose-600",
  TidakDiketahui: "bg-slate-100 text-slate-700 ring-slate-200",
};
export const LENCANA = "h-5 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset";

export function LencanaReaksi({ jenis, derajat }: { jenis: JenisReaksi; derajat: Derajat }) {
  const nada = jenis === "Fisiologis" && derajat !== "Berat" ? NADA_DERAJAT.TidakDiketahui : NADA_DERAJAT[derajat];
  return <Badge className={cn(LENCANA, nada)}>{LABEL_JENIS[jenis]}, {LABEL_DERAJAT[derajat].toLowerCase()}</Badge>;
}
