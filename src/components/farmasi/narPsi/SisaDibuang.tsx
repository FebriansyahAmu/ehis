import { TriangleAlert } from "lucide-react";
import type { RegisterNpSisaDTO } from "@/lib/schemas/farmasi/registerNarPsi";
import { angka, fmtWaktu } from "./narPsiShared";

function BarisSisa({ waktu, namaPasien, noRM, jumlah, satuan, cara, petugas, saksi }: RegisterNpSisaDTO) {
  const { tgl, jam } = fmtWaktu(waktu);
  return (
    <li className="grid grid-cols-[4.5rem_1fr_auto] gap-x-3 px-3 py-2.5 text-xs">
      <span className="text-slate-600 tabular-nums">{tgl}<span className="block text-[11px] text-muted-foreground">{jam}</span></span>
      <div className="min-w-0 text-[11px] text-slate-600">
        <p><span className="font-medium text-slate-800">{namaPasien}</span> <span className="tabular-nums">{noRM}</span></p>
        <p>
          {[cara, `dibuang ${petugas}`, saksi && `disaksikan ${saksi}`].filter(Boolean).join(", ")}
          {!saksi && (
            <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1 text-amber-800 ring-1 ring-amber-200 ring-inset">
              <TriangleAlert aria-hidden="true" className="size-3" />tanpa saksi
            </span>
          )}
        </p>
      </div>
      <span className="text-right text-[13px] font-semibold text-slate-800 tabular-nums">{jumlah === null ? "-" : angka(jumlah)} {satuan}</span>
    </li>
  );
}

export function SisaDibuang({ sisa }: { sisa: readonly RegisterNpSisaDTO[] }) {
  if (sisa.length === 0) return null;
  return (
    <section aria-labelledby="judul-sisa-dibuang" className="flex flex-col gap-2">
      <h3 id="judul-sisa-dibuang" className="text-xs font-semibold text-slate-800">Sisa obat yang dibuang di ruangan</h3>
      <ul className="flex flex-col divide-y divide-slate-100 rounded-xl bg-white ring-1 ring-slate-200">
        {sisa.map((s) => <BarisSisa key={s.id} {...s} />)}
      </ul>
    </section>
  );
}
