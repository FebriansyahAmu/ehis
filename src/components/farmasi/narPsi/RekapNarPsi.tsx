"use client";

// Rekap bulanan Register N/P (format SIPNAP): stok awal · masuk · keluar · penyesuaian · stok akhir per
// obat. Wadah lebar → tabel (region bergulir, kepala & kolom obat lengket); wadah sempit → kartu.
// Nama obat = tombol pembuka kartu stok. Angka Geist Sans tabular-nums.

import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import type { RegisterNpObatDTO } from "@/lib/schemas/farmasi/registerNarPsi";
import { STATUS_STOK_CFG, angka, bertanda, golonganTampil, statusStok } from "./narPsiShared";

export function GolonganBadge({ golongan }: { golongan: string }) {
  const g = golonganTampil(golongan);
  return (
    <span title={g.label} className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-px text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200 ring-inset tabular-nums">
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", g.dot)} />
      {g.singkat}
    </span>
  );
}

export function StatusStokBadge({ o }: { o: RegisterNpObatDTO }) {
  const c = STATUS_STOK_CFG[statusStok(o)];
  return <span className={cn("inline-flex rounded-md px-1.5 py-px text-[10px] font-medium ring-1 ring-inset", c.badge)}>{c.label}</span>;
}

const sel = "border-b border-slate-100 px-3 py-2 text-right tabular-nums";

export function TabelRekap({ obat, judulId, onBuka }: { obat: readonly RegisterNpObatDTO[]; judulId: string; onBuka: (id: string) => void }) {
  return (
    <div role="region" aria-labelledby={judulId} tabIndex={0} className="max-h-[70vh] overflow-auto rounded-xl bg-white shadow-xs ring-1 ring-slate-200 outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <table className="w-full min-w-[54rem] border-separate border-spacing-0 text-xs">
        <thead className="sticky top-0 z-20 bg-slate-50 text-[11px] text-slate-600">
          <tr>
            <th scope="col" className="sticky left-0 z-10 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left font-medium">Obat</th>
            {["Stok awal", "Masuk", "Keluar", "Penyesuaian", "Stok akhir"].map((h) => (
              <th key={h} scope="col" className="border-b border-slate-200 px-3 py-2 text-right font-medium">{h}</th>
            ))}
            <th scope="col" className="border-b border-slate-200 px-3 py-2 text-left font-medium">Saldo kini</th>
            <th scope="col" className="border-b border-slate-200 px-3 py-2"><span className="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          {obat.map((o) => (
            <tr key={o.obatId} className="group hover:bg-slate-50/70">
              <th scope="row" className="sticky left-0 z-10 border-b border-slate-100 bg-white px-3 py-2 text-left font-normal group-hover:bg-slate-50">
                <span className="flex items-center gap-1.5">
                  <GolonganBadge golongan={o.golongan} />
                  <button
                    type="button"
                    onClick={() => onBuka(o.obatId)}
                    className="max-w-56 truncate rounded-sm text-[13px] font-semibold text-slate-900 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {o.nama}
                  </button>
                </span>
                <span className="mt-0.5 block max-w-64 truncate text-[11px] text-muted-foreground">
                  {[o.kekuatan, o.bentuk].filter(Boolean).join(" · ")} · {o.satuan}
                </span>
              </th>
              <td className={cn(sel, "text-slate-600")}>{angka(o.awal)}</td>
              <td className={cn(sel, o.masuk > 0 ? "font-medium text-emerald-700" : "text-slate-400")}>{o.masuk > 0 ? `+${angka(o.masuk)}` : "0"}</td>
              <td className={sel}>
                <span className={cn(o.keluar > 0 ? "font-medium text-rose-700" : "text-slate-400")}>{o.keluar > 0 ? `−${angka(o.keluar)}` : "0"}</span>
                {o.keluarResep > 0 && <span className="block text-[10px] text-muted-foreground">{angka(o.keluarResep)} resep</span>}
              </td>
              <td className={cn(sel, o.penyesuaian === 0 ? "text-slate-400" : "font-medium text-amber-700")}>{bertanda(o.penyesuaian)}</td>
              <td className={cn(sel, "font-semibold text-slate-900")}>{angka(o.akhir)}</td>
              <td className="border-b border-slate-100 px-3 py-2">
                <span className="flex items-center gap-1.5">
                  <span className="tabular-nums text-slate-700">{o.punyaStok ? angka(o.saldoKini) : "—"}</span>
                  <StatusStokBadge o={o} />
                </span>
              </td>
              <td className="border-b border-slate-100 px-3 py-2 text-right">
                <Button size="xs" variant="ghost" onClick={() => onBuka(o.obatId)} aria-label={`Kartu stok ${o.nama}`}>
                  Kartu stok<ChevronRight />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Angka({ label, nilai, kelas }: { label: string; nilai: string; kelas?: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[10px] text-muted-foreground">{label}</dt>
      <dd className={cn("truncate text-[13px] font-semibold tabular-nums text-slate-800", kelas)}>{nilai}</dd>
    </div>
  );
}

export function KartuRekap({ o, onBuka }: { o: RegisterNpObatDTO; onBuka: (id: string) => void }) {
  return (
    <article className="relative flex flex-col gap-2 rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200 transition-colors hover:ring-slate-300">
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <GolonganBadge golongan={o.golongan} />
            <button
              type="button"
              onClick={() => onBuka(o.obatId)}
              className="truncate rounded-sm text-[13px] font-semibold text-slate-900 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {o.nama}
            </button>
          </span>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{[o.kekuatan, o.bentuk].filter(Boolean).join(" · ")} · {o.satuan}</p>
        </div>
        <StatusStokBadge o={o} />
      </header>
      <dl className="grid grid-cols-4 gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
        <Angka label="Awal" nilai={angka(o.awal)} kelas="text-slate-600" />
        <Angka label="Masuk" nilai={o.masuk > 0 ? `+${angka(o.masuk)}` : "0"} kelas={o.masuk > 0 ? "text-emerald-700" : "text-slate-400"} />
        <Angka label="Keluar" nilai={o.keluar > 0 ? `−${angka(o.keluar)}` : "0"} kelas={o.keluar > 0 ? "text-rose-700" : "text-slate-400"} />
        <Angka label="Akhir" nilai={angka(o.akhir)} />
      </dl>
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
        {o.mutasi.length} mutasi
        {o.penyesuaian !== 0 && <> · penyesuaian {bertanda(o.penyesuaian)}</>}
        <ChevronRight aria-hidden="true" className="ml-auto size-3.5 text-slate-400" />
      </p>
    </article>
  );
}
