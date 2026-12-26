import { FileMinus2 } from "lucide-react";
import type { NotaKoreksiDTO } from "@/lib/schemas/billing/notaKoreksi";
import { waktuSingkat } from "@/lib/time/localTime";
import { fmtRupiah } from "./invoiceShared";

function Nota({ nota }: { nota: NotaKoreksiDTO }) {
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h4 className="text-xs font-semibold text-slate-900 tabular-nums">{nota.nomor}</h4>
        <p className="text-sm font-semibold text-slate-900 tabular-nums">−{fmtRupiah(nota.total)}</p>
      </div>
      <p className="text-xs/relaxed text-slate-600">
        {nota.alasan}. Dicatat {nota.dibuatOleh}, <time dateTime={nota.dibuatPada}>{waktuSingkat(nota.dibuatPada)}</time>
      </p>
      <ul className="mt-1.5 space-y-0.5 text-xs text-slate-700 tabular-nums">
        {nota.items.map(({ id, nama, qty, satuan, nilai }) => (
          <li key={id} className="flex justify-between gap-4">
            <span className="min-w-0">{nama}, {qty} {satuan}</span>
            <span className="shrink-0">−{fmtRupiah(nilai)}</span>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function NotaKoreksi({ daftar }: { daftar: readonly NotaKoreksiDTO[] }) {
  if (daftar.length === 0) return null;
  return (
    <section aria-labelledby="nota-koreksi" className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <header className="flex items-start gap-2 border-b border-slate-100 px-4 py-2.5">
        <FileMinus2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
        <div>
          <h3 id="nota-koreksi" className="text-xs font-semibold text-slate-900">Nota koreksi</h3>
          <p className="text-xs text-slate-600">Mengurangi tagihan yang sudah final tanpa mengubah rinciannya</p>
        </div>
      </header>
      <ul className="divide-y divide-slate-100">
        {daftar.map((nota) => <Nota key={nota.id} nota={nota} />)}
      </ul>
    </section>
  );
}
