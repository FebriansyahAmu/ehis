import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/ui/utils";

interface Props {
  kunci: string;
  label: string;
  satuan: string;
  nilai: string;
  papanKetik?: "numeric" | "decimal" | "text";
  galat?: string;
  galatLangsung: string | null;
  jarang?: boolean;
  ket?: string;
  aksi?: ReactNode;
  onUbah: (nilai: string) => void;
}

export function MedanAngka({ kunci, label, satuan, nilai, papanKetik = "numeric", galat, galatLangsung, jarang = false, ket, aksi, onUbah }: Props) {
  const [ditinggal, setDitinggal] = useState(false);
  const salah = galat ?? (ditinggal ? galatLangsung : null);
  const perluDicek = ditinggal && !salah && jarang;
  const pesan = salah || (perluDicek ? "Jarang terjadi, periksa lagi" : ket);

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
          inputMode={papanKetik}
          autoComplete="off"
          maxLength={5}
          value={nilai}
          onChange={(e) => {
            setDitinggal(false);
            onUbah(e.target.value);
          }}
          onBlur={() => setDitinggal(true)}
          aria-invalid={salah ? true : undefined}
          aria-describedby={pesan ? `${kunci}-ket` : undefined}
          className="h-8 bg-white pr-12 tabular-nums"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-slate-500">{satuan}</span>
      </div>
      {pesan && (
        <p id={`${kunci}-ket`} className={cn("mt-1 text-[11px]", salah ? "text-rose-700" : perluDicek ? "text-amber-800" : "text-slate-600")}>{pesan}</p>
      )}
    </div>
  );
}
