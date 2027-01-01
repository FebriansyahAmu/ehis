import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import type { UkuranBerbatas } from "@/lib/vital/batas";
import { galatSatuUkuran, jarangTerjadi } from "./isianVital";
import type { PropsIsianVital } from "./propsIsian";

const BERDESIMAL: readonly UkuranBerbatas[] = ["suhu", "beratBadan", "tinggiBadan"];

interface Props extends Pick<PropsIsianVital, "id" | "isian" | "kelompok" | "galat" | "onUbah"> {
  ukuran: UkuranBerbatas;
  label: string;
  satuan: string;
  ket?: string;
  aksi?: ReactNode;
}

export function IsianAngka({ id, isian, kelompok, galat, onUbah, ukuran, label, satuan, ket, aksi }: Props) {
  const [ditinggal, setDitinggal] = useState(false);
  const kunci = kunciMedan(id, ukuran);
  const salah = galat[ukuran] ?? (ditinggal ? galatSatuUkuran(isian, ukuran, kelompok) : null);
  const jarang = ditinggal && !salah && jarangTerjadi(isian, ukuran, kelompok);
  const pesan = salah || (jarang ? "Jarang terjadi, periksa lagi" : ket);

  return (
    <div data-medan={kunci} className="min-w-0">
      <div className="mb-1 flex min-h-6 items-center justify-between gap-1">
        <Label htmlFor={kunci} className="text-xs text-slate-800">{label}<span className="sr-only">, {satuan}</span></Label>
        {aksi}
      </div>
      <div className="relative">
        <Input
          id={kunci}
          type="text"
          inputMode={BERDESIMAL.includes(ukuran) ? "decimal" : "numeric"}
          autoComplete="off"
          maxLength={5}
          value={isian[ukuran]}
          onChange={(e) => {
            setDitinggal(false);
            onUbah({ [ukuran]: e.target.value });
          }}
          onBlur={() => setDitinggal(true)}
          aria-invalid={salah ? true : undefined}
          aria-describedby={pesan ? `${kunci}-ket` : undefined}
          className="h-8 bg-white pr-12 tabular-nums"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-slate-500">{satuan}</span>
      </div>
      {pesan && (
        <p id={`${kunci}-ket`} className={cn("mt-1 text-[11px]", salah ? "text-rose-700" : jarang ? "text-amber-800" : "text-slate-600")}>{pesan}</p>
      )}
    </div>
  );
}
