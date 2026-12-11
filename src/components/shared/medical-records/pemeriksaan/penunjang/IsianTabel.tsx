"use client";

// Isian bertipe tabel (mis. KHS per saraf, EMG jarum per otot). Tiap baris = kartu ringkas dengan label
// terlihat per kolom (tetap terbaca di layar sempit); pilihan kolom = Select shadcn agar baris tetap padat.

import { useId } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/ui/utils";
import type { IsianTabel as DefTabel, KolomTabel, KonteksPasien, NilaiBaris } from "@/lib/pemeriksaan/penunjang";
import { AngkaField } from "./IsianField";
import { SENTUH } from "./penunjangUi";

function KolomInput({
  kol, value, onChange, konteks,
}: {
  kol: KolomTabel;
  value: number | string | undefined;
  onChange: (v: number | string | undefined) => void;
  konteks: KonteksPasien;
}) {
  const id = useId();
  if (kol.tipe === "angka") {
    return <AngkaField def={kol} value={typeof value === "number" ? value : undefined} onChange={onChange} konteks={konteks} ringkas />;
  }
  if (kol.tipe === "pilih") {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor={id} className="text-[11px] font-medium text-slate-600">{kol.label}</Label>
        <Select value={typeof value === "string" ? value : ""} onValueChange={(v) => onChange(v || undefined)}>
          <SelectTrigger id={id} size="sm" className="h-8 w-full bg-white text-xs">
            <SelectValue placeholder="Pilih…" />
          </SelectTrigger>
          <SelectContent>
            {kol.opsi.map((o) => <SelectItem key={o.v} value={o.v} className="text-xs">{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className="text-[11px] font-medium text-slate-600">{kol.label}</Label>
      <Input
        id={id}
        value={typeof value === "string" ? value : ""}
        maxLength={kol.maks ?? 120}
        placeholder={kol.placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)}
        className="h-8 bg-white text-xs"
      />
    </div>
  );
}

export function IsianTabel({
  def, value, onChange, konteks,
}: {
  def: DefTabel;
  value: NilaiBaris[];
  onChange: (v: NilaiBaris[] | undefined) => void;
  konteks: KonteksPasien;
}) {
  const ubahBaris = (i: number, key: string, v: number | string | undefined) => {
    const next = value.map((b, j) => {
      if (j !== i) return b;
      const salin = { ...b };
      if (v === undefined) delete salin[key];
      else salin[key] = v;
      return salin;
    });
    onChange(next);
  };
  const hapus = (i: number) => {
    const next = value.filter((_, j) => j !== i);
    onChange(next.length ? next : undefined);
  };
  const penuh = value.length >= def.maksBaris;

  return (
    <div className="flex flex-col gap-2">
      {value.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
          Belum ada baris — {def.labelTambah.toLowerCase()} untuk mulai mencatat.
        </p>
      )}
      <ol className="flex flex-col gap-2">
        {value.map((b, i) => (
          <li key={i} className="rounded-lg border border-slate-200 bg-slate-50/50 p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold tabular-nums text-slate-500">{def.label} · {i + 1}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => hapus(i)}
                aria-label={`Hapus baris ${i + 1}`}
                className={cn("text-slate-400 hover:bg-rose-50 hover:text-rose-600", SENTUH)}
              >
                <Trash2 />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4 @3xl:grid-cols-8">
              {def.kolom.map((kol) => (
                <div key={kol.key} className={cn(kol.tipe === "teks" && "col-span-2")}>
                  <KolomInput kol={kol} value={b[kol.key]} onChange={(v) => ubahBaris(i, kol.key, v)} konteks={konteks} />
                </div>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="xs" disabled={penuh} onClick={() => onChange([...value, {}])}>
          <Plus /> {def.labelTambah}
        </Button>
        {penuh && <span className="text-[10px] text-slate-400">Maksimal {def.maksBaris} baris</span>}
      </div>
    </div>
  );
}
