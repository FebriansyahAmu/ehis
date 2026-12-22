"use client";

// Ubah nama di tempat: teks + tombol pensil → isian (Enter simpan, Esc batal). Loket juga punya isian
// huruf struk. Fokus masuk ke isian saat dibuka dan kembali ke tombol pensil saat selesai.

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { formatNomor, rapikanHuruf } from "@/lib/antrean/loketAntrean";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";

export function UbahNama({ nilai, label, huruf, periksa, onSimpan, children, aksi }: {
  nilai: string;
  /** Nama medan, mis. "Nama Loket 1". */
  label: string;
  /** Huruf nomor struk (loket saja). `ket` = akibat memakai huruf itu, mis. bertukar dengan loket lain. */
  huruf?: { nilai: string; ket: (v: string) => string | null };
  /** Pesan galat nama, atau null bila boleh disimpan. */
  periksa: (v: string) => string | null;
  onSimpan: (nama: string, huruf: string) => void;
  /** Tampilan saat tidak diubah. */
  children: ReactNode;
  /** Tombol lain di samping pensil. */
  aksi?: ReactNode;
}) {
  const id = useId();
  const pensil = useRef<HTMLButtonElement>(null);
  const refHuruf = useRef<HTMLInputElement>(null);
  const [teks, setTeks] = useState<string | null>(null);
  const [awalan, setAwalan] = useState("");
  const [galat, setGalat] = useState<{ di: "nama" | "huruf"; pesan: string } | null>(null);

  function tutup() {
    setTeks(null);
    setGalat(null);
    requestAnimationFrame(() => pensil.current?.focus());
  }

  function simpan() {
    const v = (teks ?? "").trim();
    const pesan = v === "" ? "Nama tidak boleh kosong" : periksa(v);
    if (huruf && awalan === "") {
      refHuruf.current?.focus();
      return setGalat({ di: "huruf", pesan: "Isi 1 atau 2 huruf untuk nomor struk" });
    }
    if (pesan) return setGalat({ di: "nama", pesan });
    if (v !== nilai || awalan !== (huruf?.nilai ?? "")) onSimpan(v, awalan);
    tutup();
  }

  function buka() {
    setTeks(nilai);
    setAwalan(huruf?.nilai ?? "");
  }

  const batalEsc = (e: KeyboardEvent) => {
    if (e.key === "Escape") tutup();
  };

  if (teks === null) {
    return (
      <div className="flex min-w-0 items-center gap-1">
        <div className="min-w-0 flex-1">{children}</div>
        <Button ref={pensil} type="button" variant="ghost" size="icon-xs" className={cn(SENTUH, "text-muted-foreground")} onClick={buka}>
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
        {huruf && (
          <>
            <label htmlFor={`${id}-huruf`} className="sr-only">
              Huruf nomor struk
            </label>
            <Input
              ref={refHuruf}
              id={`${id}-huruf`}
              value={awalan}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={galat?.di === "huruf" ? true : undefined}
              aria-describedby={`${id}-ket`}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                setAwalan(rapikanHuruf(e.target.value));
                setGalat(null);
              }}
              onKeyDown={batalEsc}
              className={cn(MEDAN_INPUT, "h-7 w-10 shrink-0 px-1 text-center font-semibold")}
            />
          </>
        )}
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Input
          id={id}
          autoFocus
          value={teks}
          maxLength={40}
          autoComplete="off"
          aria-invalid={galat?.di === "nama" ? true : undefined}
          aria-describedby={galat?.di === "nama" ? `${id}-galat` : undefined}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setTeks(e.target.value);
            setGalat(null);
          }}
          onKeyDown={batalEsc}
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
      {galat ? (
        <p id={galat.di === "nama" ? `${id}-galat` : `${id}-ket`} role="alert" className="text-[11px] text-rose-700">
          {galat.pesan}
        </p>
      ) : (
        huruf && (
          <p id={`${id}-ket`} className="text-[11px] text-muted-foreground tabular-nums">
            {awalan ? `Struk ${formatNomor(awalan, 1)}, ${formatNomor(awalan, 2)}, dst. ` : "Huruf nomor struk, misalnya A. "}
            {awalan && awalan !== huruf.nilai && huruf.ket(awalan)}
          </p>
        )
      )}
    </form>
  );
}
