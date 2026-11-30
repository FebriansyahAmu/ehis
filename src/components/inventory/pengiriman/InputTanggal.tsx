"use client";

// Isian tanggal kalender lewat ketik — bukan <input type="date"> bawaan maupun DatePicker. Teks +
// inputMode numeric (papan ketik angka di ponsel/tablet gudang); dibaca saat keluar dari isian
// (blur) atau Enter, lalu dirapikan ke DD/MM/YYYY. Dengan `bolehBulan`, "06/2027" dibaca sebagai
// akhir bulan (konvensi ED di kemasan). Pratinjau tanggal tampil selama mengetik; galat format baru
// muncul setelah keluar dari isian dan hilang begitu isian diubah. Galat ditautkan lewat
// aria-describedby hanya selama tampil.
// Komponen shadcn: Input · Button.

import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/ui/utils";
import { fmtTanggal } from "../beranda/berandaShared";
import { MEDAN_INPUT } from "../barang/InputAngka";
import { keIsian, uraiTanggal } from "./pengirimanShared";

export interface InfoTanggal {
  teks: string;
  nada?: "rose" | "amber";
}

export default function InputTanggal({
  id,
  label,
  value,
  onChange,
  bolehBulan = false,
  petunjuk,
  info,
  pintasan,
  galatLuar,
  className,
}: {
  id: string;
  label: string;
  /** "YYYY-MM-DD" atau "" (kosong). */
  value: string;
  /** `valid` = false bila isian tidak bisa dibaca (nilai dikirim ""). */
  onChange: (ymd: string, valid: boolean) => void;
  bolehBulan?: boolean;
  /** Contoh format, tampil di bawah label (bukan placeholder saja). */
  petunjuk: string;
  /** Keterangan tambahan untuk tanggal yang sah (mis. sisa waktu sampai ED). */
  info?: (ymd: string) => InfoTanggal | null;
  pintasan?: readonly { label: string; ymd: string }[];
  /** Galat aturan dari luar (mis. tanggal terima di masa depan) — dihitung pemanggil dari `value`. */
  galatLuar?: string | null;
  className?: string;
}) {
  const [teks, setTeks] = useState(() => keIsian(value));
  const [nilaiLalu, setNilaiLalu] = useState(value);
  const [galat, setGalat] = useState<string | null>(null);

  // Nilai diubah dari luar (pintasan, reset form) → teks mengikuti, kecuali teks sekarang memang
  // sudah mewakili nilai itu (termasuk teks tak sah yang sengaja dibiarkan untuk diperbaiki).
  if (value !== nilaiLalu) {
    setNilaiLalu(value);
    const h = uraiTanggal(teks, bolehBulan);
    const sama = h === null ? value === "" : h.ok ? h.ymd === value : value === "";
    if (!sama) {
      setTeks(keIsian(value));
      setGalat(null);
    }
  }

  const terapkan = () => {
    const h = uraiTanggal(teks, bolehBulan);
    if (h === null) {
      setGalat(null);
      onChange("", true);
    } else if (!h.ok) {
      setGalat(h.pesan);
      onChange("", false);
    } else {
      setGalat(null);
      setTeks(keIsian(h.ymd));
      onChange(h.ymd, true);
    }
  };

  const pratinjau = galat ? null : uraiTanggal(teks, bolehBulan);
  const infoSah = pratinjau?.ok ? (info?.(pratinjau.ymd) ?? null) : null;
  const galatTampil = galat ?? galatLuar ?? null;
  const idPetunjuk = `${id}-petunjuk`;
  const idPesan = `${id}-pesan`;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-[11px] font-medium text-muted-foreground">
        {label}
      </label>
      <span id={idPetunjuk} className="-mt-1 text-[10.5px] text-muted-foreground/80">
        {petunjuk}
      </span>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        value={teks}
        placeholder={bolehBulan ? "bb/tttt" : "hh/bb/tttt"}
        aria-invalid={galatTampil ? true : undefined}
        aria-describedby={galatTampil ? `${idPetunjuk} ${idPesan}` : idPetunjuk}
        onChange={(e) => {
          setTeks(e.target.value);
          if (galat) setGalat(null);
        }}
        onBlur={terapkan}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            terapkan();
          }
        }}
        className={cn(MEDAN_INPUT, "tabular-nums")}
      />
      {pintasan && pintasan.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {pintasan.map((p) => (
            <Button
              key={p.label}
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={value === p.ymd}
              onClick={() => {
                setTeks(keIsian(p.ymd));
                setGalat(null);
                onChange(p.ymd, true);
              }}
              className="h-6 px-2 text-[11px] text-muted-foreground aria-pressed:bg-emerald-50 aria-pressed:text-emerald-800"
            >
              {p.label}
            </Button>
          ))}
        </div>
      )}
      {galatTampil ? (
        <p id={idPesan} className="flex items-start gap-1 text-[11px] text-rose-700">
          <CircleAlert role="img" aria-label="Galat" className="mt-px size-3.5 shrink-0" />
          {galatTampil}
        </p>
      ) : pratinjau?.ok ? (
        <p className={cn("text-[11px] tabular-nums", infoSah?.nada === "rose" ? "text-rose-700" : infoSah?.nada === "amber" ? "text-amber-800" : "text-muted-foreground")}>
          {fmtTanggal(pratinjau.ymd)}
          {pratinjau.bulanSaja && " (akhir bulan)"}
          {infoSah && ` · ${infoSah.teks}`}
        </p>
      ) : null}
    </div>
  );
}
