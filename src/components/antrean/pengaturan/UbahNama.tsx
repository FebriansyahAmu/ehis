"use client";

// Ubah nama di tempat: teks + tombol pensil → isian (Enter simpan, Esc batal). Fokus masuk ke isian
// saat dibuka dan kembali ke tombol pensil saat selesai.

import { useId, useRef, useState, type ReactNode } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";

export function UbahNama({ nilai, label, periksa, onSimpan, children, aksi }: {
  nilai: string;
  /** Nama medan, mis. "Nama Loket 1". */
  label: string;
  /** Pesan galat, atau null bila boleh disimpan. */
  periksa: (v: string) => string | null;
  onSimpan: (v: string) => void;
  /** Tampilan saat tidak diubah. */
  children: ReactNode;
  /** Tombol lain di samping pensil. */
  aksi?: ReactNode;
}) {
  const id = useId();
  const pensil = useRef<HTMLButtonElement>(null);
  const [teks, setTeks] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  function tutup() {
    setTeks(null);
    setGalat(null);
    requestAnimationFrame(() => pensil.current?.focus());
  }

  function simpan() {
    const v = (teks ?? "").trim();
    const pesan = v === "" ? "Nama tidak boleh kosong" : periksa(v);
    if (pesan) return setGalat(pesan);
    if (v !== nilai) onSimpan(v);
    tutup();
  }

  if (teks === null) {
    return (
      <div className="flex min-w-0 items-center gap-1">
        <div className="min-w-0 flex-1">{children}</div>
        <Button ref={pensil} type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-muted-foreground")} onClick={() => setTeks(nilai)}>
          <Pencil aria-hidden="true" />
          <span className="sr-only">Ubah {label}</span>
        </Button>
        {aksi}
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex min-w-0 flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
    >
      <div className="flex items-center gap-1">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Input
          id={id}
          autoFocus
          value={teks}
          maxLength={40}
          autoComplete="off"
          aria-invalid={galat ? true : undefined}
          aria-describedby={galat ? `${id}-galat` : undefined}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setTeks(e.target.value);
            setGalat(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") tutup();
          }}
          className={cn(MEDAN_INPUT, "h-7 min-w-0 flex-1")}
        />
        <Button type="submit" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-emerald-700")}>
          <Check aria-hidden="true" />
          <span className="sr-only">Simpan nama</span>
        </Button>
        <Button type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-muted-foreground")} onClick={tutup}>
          <X aria-hidden="true" />
          <span className="sr-only">Batal mengubah nama</span>
        </Button>
      </div>
      {galat && (
        <p id={`${id}-galat`} role="alert" className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </form>
  );
}
