"use client";

// Primitif bersama dialog "Daftarkan kunjungan": grup kartu pilihan (shadcn RadioGroup / Radix —
// semua opsi selalu terlihat, panah keyboard berpindah, tanpa dropdown), penanda terpilih, galat
// muat dengan "Coba lagi", dan pemuat data ber-kunci (`useMuat`) yang tak menampilkan data basi.

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { Check, RotateCcw, TriangleAlert } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";

const gabung = (...ids: (string | false | null | undefined)[]) => ids.filter(Boolean).join(" ") || undefined;

/** Fokus ke isian dengan id tsb.; bila pembungkus (fieldset), ke kontrol pertama di dalamnya. */
export function fokusIsian(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const t = el.matches("input, textarea, button, [tabindex]")
    ? el
    : el.querySelector<HTMLElement>("[data-state=checked], input, textarea, button:not([disabled]), [tabindex]:not([tabindex='-1'])");
  t?.focus();
  t?.scrollIntoView({ block: "nearest" });
}

/** Grup kartu pilihan — fieldset + legend + RadioGroup. Galat ditautkan lewat aria-describedby. */
export function GrupKartu({
  id, label, hint, galat, wajib = false, value, onChange, className, children, aksi,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  galat?: string;
  wajib?: boolean;
  value: string;
  onChange: (v: string) => void;
  className?: string;
  children: ReactNode;
  /** Kontrol di kanan legend (mis. kolom saring). */
  aksi?: ReactNode;
}) {
  const idLegend = `${id}-legend`;
  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-1.5">
      <legend id={idLegend} className="mb-1 text-[11px] font-medium text-slate-600">
        {label}
        {wajib && <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>}
      </legend>
      {aksi}
      <RadioGroup
        value={value}
        onValueChange={onChange}
        aria-labelledby={idLegend}
        aria-required={wajib || undefined}
        aria-invalid={galat ? true : undefined}
        aria-describedby={gabung(hint && `${id}-hint`, galat && `${id}-galat`)}
        className={cn("grid gap-2", className)}
      >
        {children}
      </RadioGroup>
      {hint && <p id={`${id}-hint`} className="text-[11px] text-muted-foreground">{hint}</p>}
      {galat && <p id={`${id}-galat`} className="text-[11px] text-rose-700">{galat}</p>}
    </fieldset>
  );
}

/** Satu kartu pilihan. Terpilih = latar emerald lembut + cincin + centang (bukan warna saja). */
export function KartuOpsi({
  value, disabled, className, children, "aria-label": ariaLabel,
}: {
  value: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "group/opsi relative flex min-w-0 items-start gap-2.5 rounded-lg bg-slate-50 p-2.5 text-left ring-1 ring-slate-200 ring-inset transition-colors",
        "hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        "disabled:cursor-not-allowed disabled:hover:bg-slate-50",
        "data-[state=checked]:bg-emerald-50/70 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-500",
        className,
      )}
    >
      {children}
    </RadioGroupPrimitive.Item>
  );
}

/** Lingkaran centang di pojok kartu (muncul saat terpilih). */
export function TandaPilih({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ring-1 ring-slate-300 ring-inset transition-colors",
        "group-data-[state=checked]/opsi:bg-emerald-600 group-data-[state=checked]/opsi:ring-emerald-600",
        className,
      )}
    >
      <Check className="hidden size-2.5 text-white group-data-[state=checked]/opsi:block" strokeWidth={3.5} />
    </span>
  );
}

/** Galat muat data master (ruangan/dokter/paket) — pesan + Coba lagi. */
export function GagalMuat({ pesan, onUlang }: { pesan: string; onUlang: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900 ring-1 ring-rose-200 ring-inset">
      <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1">{pesan}</span>
      <Button type="button" size="xs" variant="outline" onClick={onUlang} className={cn(SENTUH, "bg-white")}>
        <RotateCcw aria-hidden="true" />
        Coba lagi
      </Button>
    </div>
  );
}

/** Inisial nama dokter (tanpa gelar dr./Sp.). */
export function inisialDokter(nama: string): string {
  const inti = nama.replace(/\b(dr|drg|prof|ns)\.?\s*/gi, "").split(",")[0];
  const kata = inti.split(/\s+/).filter(Boolean);
  return (kata.slice(0, 2).map((k) => k[0]).join("") || "?").toUpperCase();
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

/**
 * Pemuat data ber-kunci. `kunci = null` → tidak memuat. Hasil hanya dipakai bila kuncinya sama
 * dengan kunci saat ini (ganti ruangan → tak menampilkan dokter ruangan lama). `onData` dipanggil
 * di callback async (mis. auto-pilih bila hanya satu dokter).
 */
export function useMuat<T>(
  kunci: string | null,
  muat: (signal: AbortSignal) => Promise<T>,
  onData?: (data: T) => void,
): { data: T | null; memuat: boolean; galat: boolean; ulang: () => void } {
  const [ulangKe, setUlangKe] = useState(0);
  const [hasil, setHasil] = useState<{ k: string; data: T | null; galat: boolean } | null>(null);
  const jalankan = useEffectEvent((signal: AbortSignal) => muat(signal));
  const sesudah = useEffectEvent((data: T) => onData?.(data));
  const k = kunci === null ? null : `${kunci}#${ulangKe}`;

  useEffect(() => {
    if (k === null) return;
    const ac = new AbortController();
    jalankan(ac.signal)
      .then((data) => {
        if (ac.signal.aborted) return;
        setHasil({ k, data, galat: false });
        sesudah(data);
      })
      .catch((e) => {
        if (!isAbort(e) && !ac.signal.aborted) setHasil({ k, data: null, galat: true });
      });
    return () => ac.abort();
  }, [k]);

  const kini = k !== null && hasil !== null && hasil.k === k ? hasil : null;
  return {
    data: kini ? kini.data : null,
    memuat: k !== null && !kini,
    galat: kini ? kini.galat : false,
    ulang: () => setUlangKe((n) => n + 1),
  };
}
