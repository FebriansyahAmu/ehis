"use client";

import { CheckCircle2, Info as IkonInfo } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { IsianBatch } from "@/components/farmasi/batch/IsianBatch";
import type { BarisBatch } from "@/components/farmasi/batch/barisBatch";
import type { FarmasiOrder, FarmasiOrderItem } from "@/components/farmasi/farmasiShared";
import { BarisCentang, Info, PenandaObat, satuan, TeksLasa } from "../layananShared";
import { obatSiap, perluKeluar, type CekObat } from "./isianSerah";

export const idCek = (prefix: string, itemId: string, k: keyof CekObat) => `${prefix}-${k}-${itemId}`;

interface BatchObat {
  id: string;
  baris: BarisBatch[];
  galat: string | null;
  onUbah: (baris: BarisBatch[]) => void;
}

export default function KartuSiapkanObat({ prefix, order, item, cek, onCek, tandaiKurang, batch }: {
  prefix: string;
  order: FarmasiOrder;
  item: FarmasiOrderItem;
  cek: CekObat;
  onCek: (k: keyof CekObat, v: boolean) => void;
  tandaiKurang: boolean;
  batch: BatchObat | null;
}) {
  const siap = obatSiap(item, cek);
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
            {siap && <span className="sr-only">, siap diserahkan</span>}
          </p>
          <PenandaObat item={item} className="mt-1" />
        </div>
        <p className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">
          {item.jumlah} <span className="text-xs font-normal text-slate-600">{satuan(item)}</span>
        </p>
      </div>

      <dl className="mx-4 mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-slate-50 px-3 py-2 @2xl:grid-cols-5">
        <Info label="Pasien">{order.namaPasien}<span className="block text-[11px] font-normal text-slate-600 tabular-nums">{order.noRM}</span></Info>
        <Info label="Obat">{item.namaObat}</Info>
        <Info label="Dosis">{item.dosis || "—"}{item.dosisSekali ? ` · sekali ${item.dosisSekali}` : ""}</Info>
        <Info label="Rute">{item.rute || "—"}</Info>
        <Info label="Waktu">{item.signa || "—"}{item.aturanPakai ? ` · ${item.aturanPakai}` : ""}</Info>
      </dl>

      {item.sudahDiganti > 0 && (
        <p className="mx-4 mt-2 flex items-start gap-1.5 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">
          <IkonInfo aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <span className="tabular-nums">
            {item.sudahDiganti} {satuan(item)} sudah keluar untuk mengisi troli ruangan. Siapkan {perluKeluar(item)} {satuan(item)} lagi.
          </span>
        </p>
      )}
      {item.sisaTroli > 0 && (
        <p className="mx-4 mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <IkonInfo aria-hidden="true" className="mt-px size-3.5 shrink-0" />
          <span className="tabular-nums">
            Pasien sudah memakai {item.sisaTroli} {satuan(item)} dari troli ruangan. Minta ruangan mengembalikannya ke troli dari obat yang Anda serahkan.
          </span>
        </p>
      )}

      {batch && (
        <div className="mx-4 mt-3">
          <IsianBatch
            id={batch.id}
            namaObat={item.namaObat}
            satuan={satuan(item)}
            perlu={perluKeluar(item)}
            baris={batch.baris}
            stok={item.batchStok}
            onUbah={batch.onUbah}
            galat={batch.galat}
          />
        </div>
      )}

      <fieldset className="px-2 pt-1.5 pb-2">
        <legend className="sr-only">Pemeriksaan {item.namaObat}</legend>
        <div className="grid gap-0.5 @2xl:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
          <BarisCentang id={idCek(prefix, item.id, "label")} checked={cek.label} onChange={(v) => onCek("label", v)} invalid={tandaiKurang}>
            Label dan etiket terpasang
          </BarisCentang>
          {item.isLASA && (
            <BarisCentang id={idCek(prefix, item.id, "lasa")} checked={cek.lasa} onChange={(v) => onCek("lasa", v)} invalid={tandaiKurang}>
              <TeksLasa item={item} />
            </BarisCentang>
          )}
          <BarisCentang id={idCek(prefix, item.id, "limaBenar")} checked={cek.limaBenar} onChange={(v) => onCek("limaBenar", v)} invalid={tandaiKurang}>
            Pasien, obat, dosis, rute, dan waktunya benar
          </BarisCentang>
        </div>
        {item.isHAM && (
          <p className="px-2 pt-1 text-[11px] text-rose-800">Obat High Alert: minta rekan memeriksa ulang dosis dan rutenya sebelum diserahkan.</p>
        )}
      </fieldset>
    </li>
  );
}
