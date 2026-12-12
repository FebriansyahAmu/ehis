"use client";

// Satu baris sistem organ: Tidak diperiksa · Normal · Abnormal.
// Normal → kalimat baku (bisa disunting). Abnormal → temuan cepat + uraian (wajib salah satu).

import { useId } from "react";
import { CircleAlert, RotateCcw } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import type { DefSistem, HasilSistem } from "@/lib/pemeriksaan/fisik/katalogFisik";
import { ChipTemuan, Segmen } from "./fisikUi";

type Pilihan = "tidak" | "normal" | "abnormal";

export function SistemBaris({
  def, nilai, onChange, galat,
}: {
  def: DefSistem;
  nilai: HasilSistem | undefined;
  onChange: (v: HasilSistem | undefined) => void;
  galat?: string;
}) {
  const uid = useId();
  const pilihan: Pilihan = nilai?.status ?? "tidak";
  const idGalat = `${uid}-galat`;

  function pilih(p: Pilihan) {
    if (p === pilihan) return;
    if (p === "tidak") return onChange(undefined);
    if (p === "normal") return onChange({ status: "normal", teks: def.normal, temuan: [] });
    onChange({ status: "abnormal", teks: "", temuan: [] });
  }

  function toggleTemuan(id: string) {
    if (!nilai) return;
    const ada = nilai.temuan.includes(id);
    onChange({ ...nilai, temuan: ada ? nilai.temuan.filter((x) => x !== id) : [...nilai.temuan, id] });
  }

  return (
    <li
      className={cn(
        "grid gap-x-4 gap-y-2 px-4 py-3 @2xl:grid-cols-[11rem_1fr]",
        pilihan === "abnormal" && "bg-red-50/40",
        galat && "bg-red-50/70",
      )}
    >
      <div className="flex items-center gap-2 @2xl:pt-0.5">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 shrink-0 rounded-full",
            pilihan === "normal" ? "bg-emerald-500" : pilihan === "abnormal" ? "bg-red-500" : "bg-slate-300",
          )}
        />
        <span className="text-sm font-medium text-slate-800">{def.label}</span>
        {def.opsional && <span className="text-[11px] text-slate-400">opsional</span>}
      </div>

      <div className="min-w-0 space-y-2">
        <Segmen<Pilihan>
          label={`Hasil pemeriksaan ${def.label}`}
          value={pilihan}
          onChange={pilih}
          idPertama={`sistem-${def.key}`}
          opsi={[
            { value: "tidak", label: "Tidak diperiksa" },
            { value: "normal", label: "Normal", dot: "bg-emerald-500" },
            { value: "abnormal", label: "Abnormal", dot: "bg-red-500" },
          ]}
        />

        {nilai?.status === "normal" && (
          <div className="space-y-1">
            <Textarea
              aria-label={`Uraian normal ${def.label}`}
              value={nilai.teks}
              onChange={(e) => onChange({ ...nilai, teks: e.target.value })}
              className="min-h-0 bg-white py-1.5 text-xs md:text-xs"
              rows={1}
            />
            {nilai.teks !== def.normal && (
              <Button type="button" variant="link" size="xs" className="h-auto px-0 text-slate-500"
                onClick={() => onChange({ ...nilai, teks: def.normal })}>
                <RotateCcw aria-hidden="true" /> Kalimat baku
              </Button>
            )}
          </div>
        )}

        {nilai?.status === "abnormal" && (
          <div className="space-y-2">
            {def.temuan.length > 0 && (
              <div role="group" aria-label={`Temuan cepat ${def.label}`} className="flex flex-wrap gap-1.5">
                {def.temuan.map((tm) => (
                  <ChipTemuan key={tm.id} aktif={nilai.temuan.includes(tm.id)} onClick={() => toggleTemuan(tm.id)}>
                    {tm.label}
                  </ChipTemuan>
                ))}
              </div>
            )}
            <Textarea
              id={`sistem-${def.key}-uraian`}
              aria-label={`Uraian temuan ${def.label}`}
              aria-invalid={galat ? true : undefined}
              aria-describedby={galat ? idGalat : undefined}
              value={nilai.teks}
              onChange={(e) => onChange({ ...nilai, teks: e.target.value })}
              placeholder="Uraikan temuan: lokasi, ukuran, derajat, sisi kanan/kiri…"
              className="min-h-14 bg-white py-1.5 text-xs md:text-xs"
            />
          </div>
        )}

        {galat && (
          <p id={idGalat} className="flex items-center gap-1 text-xs text-red-700">
            <CircleAlert aria-hidden="true" className="size-3.5" /> <span className="sr-only">Galat: </span>{galat}
          </p>
        )}
      </div>
    </li>
  );
}
