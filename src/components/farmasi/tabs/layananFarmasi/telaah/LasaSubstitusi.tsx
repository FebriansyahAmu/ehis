"use client";

// Konfirmasi LASA (wajib bila ada obat look-alike sound-alike) dan substitusi generik (opsional).
// Substitusi dicatat per obat: nama generik pengganti + alasan; perlu persetujuan dokter.

import { useState } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLASAPair, type FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { BarisCentang, Kemajuan } from "../layananShared";

export const idLasa = (prefix: string, itemId: string) => `${prefix}-lasa-${itemId}`;

export function KonfirmasiLasa({
  prefix, items, value, onChange, tandaiKurang,
}: {
  prefix: string;
  items: FarmasiOrderItem[];
  value: Record<string, boolean>;
  onChange: (id: string, v: boolean) => void;
  tandaiKurang: boolean;
}) {
  if (items.length === 0) return null;
  const n = items.filter((i) => value[i.id]).length;
  return (
    <fieldset className="rounded-xl border border-amber-200 bg-white">
      <legend className="sr-only">Konfirmasi obat LASA</legend>
      <div aria-hidden="true" className="flex items-center gap-3 border-b border-amber-100 bg-amber-50/50 px-4 py-2.5">
        <p className="flex-1 text-sm font-semibold text-slate-900">Konfirmasi LASA</p>
        <Kemajuan n={n} total={items.length} />
      </div>
      <div className="grid gap-0.5 p-2">
        {items.map((it) => {
          const pasangan = getLASAPair(it.namaObat);
          return (
            <BarisCentang
              key={it.id}
              id={idLasa(prefix, it.id)}
              checked={!!value[it.id]}
              onChange={(v) => onChange(it.id, v)}
              invalid={tandaiKurang}
              keterangan="Bandingkan nama, kekuatan & kemasan dengan obat yang mirip."
            >
              <span className="font-semibold">{it.namaObat}</span>
              {pasangan ? <> bukan tertukar dengan <span className="font-semibold">{pasangan}</span></> : " sudah dicek ulang"}
            </BarisCentang>
          );
        })}
      </div>
    </fieldset>
  );
}

export interface SubstitusiDraf { namaGenerik: string; alasan: string }

export function SubstitusiGenerik({
  prefix, items, value, onChange, galat,
}: {
  prefix: string;
  items: FarmasiOrderItem[];
  value: Record<string, SubstitusiDraf | undefined>;
  onChange: (id: string, v: SubstitusiDraf | undefined) => void;
  /** id obat yang nama generiknya kosong sesudah percobaan simpan. */
  galat: Set<string>;
}) {
  const jumlah = Object.values(value).filter(Boolean).length;
  const [buka, setBuka] = useState(jumlah > 0);
  const terbuka = buka || galat.size > 0;

  return (
    <Collapsible open={terbuka} onOpenChange={setBuka} className="rounded-xl border border-slate-200 bg-white">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RefreshCw aria-hidden="true" className="size-3.5 text-slate-500" />
          <span className="flex-1 text-sm font-semibold text-slate-900">
            Substitusi generik <span className="font-normal text-slate-500">· opsional</span>
          </span>
          {jumlah > 0 && <span className="text-[11px] font-semibold text-sky-700 tabular-nums">{jumlah} obat</span>}
          <ChevronDown aria-hidden="true" className={cn("size-4 text-slate-400 transition-transform motion-reduce:transition-none", terbuka && "rotate-180")} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="space-y-2 border-t border-slate-100 p-3">
          <p className="px-1 text-[11px] text-slate-500">Tandai obat yang diganti generik. Penggantian perlu persetujuan dokter penulis.</p>
          {items.map((it) => {
            const d = value[it.id];
            const salah = galat.has(it.id);
            const idNama = `${prefix}-sub-${it.id}`;
            return (
              <div key={it.id} className={cn("rounded-lg border px-1 py-1", d ? "border-sky-200 bg-sky-50/30" : "border-slate-100")}>
                <BarisCentang
                  id={`${prefix}-subon-${it.id}`}
                  checked={!!d}
                  onChange={(v) => onChange(it.id, v ? { namaGenerik: "", alasan: "" } : undefined)}
                >
                  <span className="font-medium">{it.namaObat}</span>
                  {it.dosis && <span className="text-slate-500"> · {it.dosis}</span>}
                </BarisCentang>
                {d && (
                  <div className="grid gap-2 px-2 pt-1 pb-2 @2xl:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor={idNama} className="text-[11px] text-slate-600">
                        Nama generik pengganti <span aria-hidden="true" className="text-rose-600">*</span>
                      </Label>
                      <Input
                        id={idNama}
                        required
                        value={d.namaGenerik}
                        aria-invalid={salah || undefined}
                        aria-describedby={salah ? `${idNama}-galat` : undefined}
                        onChange={(e) => onChange(it.id, { ...d, namaGenerik: e.target.value })}
                        placeholder="Mis. Parasetamol 500 mg"
                        className="h-8 md:text-xs"
                      />
                      {salah && <p id={`${idNama}-galat`} className="text-[11px] text-rose-700">Isi nama generik atau batalkan centangnya.</p>}
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`${idNama}-alasan`} className="text-[11px] text-slate-600">Alasan</Label>
                      <Input
                        id={`${idNama}-alasan`}
                        value={d.alasan}
                        onChange={(e) => onChange(it.id, { ...d, alasan: e.target.value })}
                        placeholder="Mis. stok kosong"
                        className="h-8 md:text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {jumlah > 0 && (
            <div className="flex justify-end">
              <Button type="button" size="xs" variant="ghost" className="text-slate-600" onClick={() => items.forEach((i) => onChange(i.id, undefined))}>
                Hapus semua substitusi
              </Button>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
