"use client";

// Catatan untuk pasien (ikut tercetak di bagian petunjuk surat). Frasa cepat = tombol toggle
// (aria-pressed) yang menambah / menghapus satu baris; textarea tetap bisa diketik bebas.

import { Plus, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const MAKS = 1000;
const FRASA = [
  "Bawa hasil laboratorium/radiologi terakhir.",
  "Bawa semua obat yang sedang diminum.",
  "Puasa 8 jam sebelum kontrol.",
  "Bawa surat kontrol dan kartu BPJS.",
  "Segera ke IGD bila keluhan memberat.",
];

const baris = (s: string) => s.split("\n").map((b) => b.trim()).filter(Boolean);

export default function BagianCatatan({
  value, onChange, labelledBy,
}: { value: string; onChange: (v: string) => void; labelledBy: string }) {
  const ada = new Set(baris(value));

  function toggle(f: string) {
    const list = baris(value);
    const next = ada.has(f) ? list.filter((b) => b !== f) : [...list, f];
    onChange(next.join("\n").slice(0, MAKS));
  }

  return (
    <div className="grid gap-2">
      <div role="group" aria-label="Frasa cepat catatan" className="flex flex-wrap gap-1.5">
        {FRASA.map((f) => {
          const on = ada.has(f);
          return (
            <Button key={f} type="button" size="xs" variant="outline" aria-pressed={on} onClick={() => toggle(f)}
              className={on ? "border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100" : "bg-white font-normal text-slate-600"}>
              {on ? <Check /> : <Plus />}{f.replace(/\.$/, "")}
            </Button>
          );
        })}
      </div>
      <Textarea
        id="sk-catatan" name="catatan" value={value} maxLength={MAKS} rows={3}
        aria-labelledby={labelledBy} aria-describedby="sk-catatan-hitung"
        placeholder="Tulis petunjuk khusus untuk pasien…"
        className="min-h-16 bg-white text-xs" onChange={(e) => onChange(e.target.value)}
      />
      <p id="sk-catatan-hitung" className="flex justify-between text-[11px] text-slate-500">
        <span>Ikut tercetak di bagian petunjuk surat untuk pasien.</span>
        <span className="tabular-nums">{value.length}/{MAKS}</span>
      </p>
    </div>
  );
}
