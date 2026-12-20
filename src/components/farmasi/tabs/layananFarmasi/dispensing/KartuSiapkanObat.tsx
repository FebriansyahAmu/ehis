"use client";

// Satu obat yang disiapkan: 5 benar (pasien · obat · dosis · rute · waktu) ditampilkan berdampingan
// dengan pemeriksaan yang harus dicentang apoteker — label & etiket, LASA (bila perlu), 5 benar.

import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { getLASAPair, type FarmasiOrder, type FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { BarisCentang, Info, PenandaObat, satuan } from "../layananShared";

export interface CekObat { label: boolean; lasa: boolean; limaBenar: boolean }

export const obatSiap = (it: FarmasiOrderItem, c: CekObat | undefined) =>
  !!c && c.label && c.limaBenar && (!it.isLASA || c.lasa);

export const idCek = (prefix: string, itemId: string, k: keyof CekObat) => `${prefix}-${k}-${itemId}`;

export default function KartuSiapkanObat({
  prefix, order, item, cek, onCek, tandaiKurang,
}: {
  prefix: string;
  order: FarmasiOrder;
  item: FarmasiOrderItem;
  cek: CekObat;
  onCek: (k: keyof CekObat, v: boolean) => void;
  tandaiKurang: boolean;
}) {
  const siap = obatSiap(item, cek);
  const pasangan = item.isLASA ? getLASAPair(item.namaObat) : null;
  const judulId = `${prefix}-obat-${item.id}`;

  return (
    <li
      aria-labelledby={judulId}
      className={cn(
        "rounded-xl border bg-white transition-colors",
        siap ? "border-emerald-200" : tandaiKurang ? "border-amber-300" : "border-slate-200",
      )}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <p id={judulId} className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            {siap && <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />}
            {item.namaObat}
            {siap && <span className="sr-only"> — siap diserahkan</span>}
          </p>
          <PenandaObat item={item} className="mt-1" />
        </div>
        <p className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">
          {item.jumlah} <span className="text-xs font-normal text-slate-500">{satuan(item)}</span>
        </p>
      </div>

      <dl className="mx-4 mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-slate-50 px-3 py-2 @2xl:grid-cols-5">
        <Info label="Pasien">{order.namaPasien}<span className="block text-[11px] font-normal text-slate-500 tabular-nums">{order.noRM}</span></Info>
        <Info label="Obat">{item.namaObat}</Info>
        <Info label="Dosis">{item.dosis || "—"}{item.dosisSekali ? ` · sekali ${item.dosisSekali}` : ""}</Info>
        <Info label="Rute">{item.rute || "—"}</Info>
        <Info label="Waktu">{item.signa || "—"}{item.aturanPakai ? ` · ${item.aturanPakai}` : ""}</Info>
      </dl>

      <fieldset className="px-2 pt-1.5 pb-2">
        <legend className="sr-only">Pemeriksaan {item.namaObat}</legend>
        <div className="grid gap-0.5 @2xl:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
          <BarisCentang id={idCek(prefix, item.id, "label")} checked={cek.label} onChange={(v) => onCek("label", v)} invalid={tandaiKurang}>
            Label & etiket terpasang
          </BarisCentang>
          {item.isLASA && (
            <BarisCentang id={idCek(prefix, item.id, "lasa")} checked={cek.lasa} onChange={(v) => onCek("lasa", v)} invalid={tandaiKurang}>
              {pasangan ? <>Bukan tertukar dengan <span className="font-semibold">{pasangan}</span></> : "Nama & kemasan LASA dicek ulang"}
            </BarisCentang>
          )}
          <BarisCentang id={idCek(prefix, item.id, "limaBenar")} checked={cek.limaBenar} onChange={(v) => onCek("limaBenar", v)} invalid={tandaiKurang}>
            5 benar sesuai dengan obat yang disiapkan
          </BarisCentang>
        </div>
        {item.isHAM && (
          <p className="px-2 pt-1 text-[11px] text-rose-800">High-alert: minta rekan memeriksa ulang dosis & rute sebelum diserahkan.</p>
        )}
      </fieldset>
    </li>
  );
}
