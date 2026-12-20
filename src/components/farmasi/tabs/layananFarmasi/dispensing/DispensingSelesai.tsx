"use client";

// Ringkasan penyerahan yang sudah tersimpan (hanya-baca).

import type { ReactNode } from "react";
import { CheckCircle2, CircleSlash, PackageCheck } from "lucide-react";
import type { FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { Info, PenandaObat, satuan } from "../layananShared";
import { EDUKASI_ITEMS } from "./CekGandaEdukasi";

function Tanda({ ya, children }: { ya: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-xs text-slate-700">
      {ya
        ? <CheckCircle2 aria-hidden="true" className="mt-px size-3.5 shrink-0 text-emerald-600" />
        : <CircleSlash aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-600" />}
      <span>{children}<span className="sr-only">{ya ? " — ya" : " — tidak"}</span></span>
    </li>
  );
}

export default function DispensingSelesai({ order }: { order: FarmasiOrder }) {
  const s = order.serahTerima;
  const edukasi = new Set(s?.edukasi ?? []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
        <PackageCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-emerald-900">Obat sudah diserahkan</p>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {s ? <>{s.apoteker || "Apoteker"} · pukul {s.waktu}</> : "Detail penyerahan tidak tersedia."}
          </p>
        </div>
      </div>

      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_18rem] @3xl:items-start">
        <section aria-labelledby="ds-obat" className="rounded-xl border border-slate-200 bg-white">
          <h3 id="ds-obat" className="border-b border-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-900">
            Obat diserahkan ({order.items.length})
          </h3>
          <ul className="divide-y divide-slate-100">
            {order.items.map((it) => (
              <li key={it.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-slate-900">{it.namaObat}</span>
                  <span className="block text-[11px] text-slate-500">{[it.signa, it.rute].filter(Boolean).join(" · ") || "—"}</span>
                  <PenandaObat item={it} className="mt-1" />
                </span>
                <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">{it.jumlah} {satuan(it)}</span>
              </li>
            ))}
          </ul>
        </section>

        {s && (
          <section aria-labelledby="ds-cek" className="space-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <h3 id="ds-cek" className="text-xs font-semibold text-slate-900">Pemeriksaan tercatat</h3>
            <ul className="space-y-1">
              <Tanda ya={!!s.semuaLabelDicetak}>Label & etiket terpasang</Tanda>
              {s.lasaKonfirmasi !== undefined && <Tanda ya={s.lasaKonfirmasi}>Konfirmasi LASA</Tanda>}
              {s.narDoubleCheck !== undefined && <Tanda ya={s.narDoubleCheck}>Cek ganda narkotika/psikotropika</Tanda>}
            </ul>
            {s.petugas2NAR && <dl><Info label="Petugas pendamping">{s.petugas2NAR}</Info></dl>}
            <div>
              <p className="mb-1 text-[11px] text-slate-500">Edukasi ({edukasi.size}/{EDUKASI_ITEMS.length})</p>
              <ul className="space-y-1">
                {EDUKASI_ITEMS.map((t) => <Tanda key={t} ya={edukasi.has(t)}>{t}</Tanda>)}
              </ul>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
