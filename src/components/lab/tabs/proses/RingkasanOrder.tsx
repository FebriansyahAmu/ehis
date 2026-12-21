"use client";

// Panel samping tab "Penerimaan & hasil": konteks order yang perlu tetap terlihat selama bekerja —
// prioritas, asal, dokter, waktu layanan berjalan vs target, catatan klinis dokter, daftar pemeriksaan,
// serta legenda status hasil & aturan nilai kritis. Lengket di layar lebar.

import { useEffect, useState } from "react";
import { Clock, Siren, Stethoscope } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { KATEGORI_CFG, TAT_TARGET, type LabOrder } from "../../labShared";

const fmtJam = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

const fmtMenit = (m: number) => (m < 60 ? `${m} mnt` : `${Math.floor(m / 60)} j ${m % 60} mnt`);

function useMenitBerjalan(dari: string | undefined, aktif: boolean): number | null {
  const [kini, setKini] = useState(() => Date.now());
  useEffect(() => {
    if (!aktif) return;
    const t = setInterval(() => setKini(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [aktif]);
  const awal = dari ? Date.parse(dari) : NaN;
  return Number.isFinite(awal) && aktif ? Math.max(0, Math.round((kini - awal) / 60_000)) : null;
}

export function RingkasanOrder({ order }: { order: LabOrder }) {
  const berjalan = order.status !== "Selesai" && order.status !== "Ditolak";
  const menit = useMenitBerjalan(order.timestamps.order, berjalan);
  const target = order.prioritas === "CITO" ? TAT_TARGET.CITO : TAT_TARGET[order.unitAsal];
  const lewat = menit !== null && menit > target;
  const hampir = menit !== null && !lewat && menit > target * 0.8;

  return (
    <aside aria-label="Ringkasan order" className="flex flex-col gap-3 @4xl:sticky @4xl:top-3 @4xl:self-start">
      <section className="rounded-xl bg-white p-3.5 shadow-xs ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn(
            "rounded-full px-2 py-px text-[10px] font-semibold",
            order.prioritas === "CITO" ? "bg-rose-600 text-white" : order.prioritas === "Segera" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700",
          )}>{order.prioritas}</span>
          <span className="rounded-full bg-sky-50 px-2 py-px text-[10px] font-medium text-sky-800 ring-1 ring-sky-200 ring-inset">{order.unitAsal}</span>
          {order.ruangan && <span className="truncate text-[11px] text-muted-foreground">{order.ruangan}</span>}
        </div>

        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[11px]">
          <dt className="text-muted-foreground">Dokter</dt>
          <dd className="truncate font-medium text-slate-800">{order.dokter || "—"}</dd>
          <dt className="text-muted-foreground">Order masuk</dt>
          <dd className="text-slate-800 tabular-nums"><time dateTime={order.timestamps.order}>{fmtJam(order.timestamps.order)}</time></dd>
          <dt className="text-muted-foreground">Diterima</dt>
          <dd className="text-slate-800 tabular-nums">{order.timestamps.terima ? <time dateTime={order.timestamps.terima}>{fmtJam(order.timestamps.terima)}</time> : "—"}</dd>
        </dl>

        {menit !== null && (
          <div className={cn(
            "mt-3 rounded-lg px-2.5 py-2 ring-1 ring-inset",
            lewat ? "bg-rose-50 ring-rose-200" : hampir ? "bg-amber-50 ring-amber-200" : "bg-slate-50 ring-slate-200",
          )}>
            <p className={cn("flex items-center gap-1.5 text-[11px] font-medium", lewat ? "text-rose-800" : hampir ? "text-amber-900" : "text-slate-700")}>
              <Clock aria-hidden="true" className="size-3.5" />
              <span className="tabular-nums">{fmtMenit(menit)}</span> sejak order
              <span className="ml-auto font-normal tabular-nums">target {fmtMenit(target)}</span>
            </p>
            <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white">
              <span
                className={cn("block h-full rounded-full", lewat ? "bg-rose-500" : hampir ? "bg-amber-500" : "bg-emerald-500")}
                style={{ width: `${Math.min(100, (menit / target) * 100)}%` }}
              />
            </span>
            {lewat && <p className="mt-1 text-[10px] text-rose-800">Lewat target waktu layanan.</p>}
          </div>
        )}

        {order.catatan && (
          <div className="mt-3 rounded-lg bg-amber-50/70 px-2.5 py-2 ring-1 ring-amber-200 ring-inset">
            <p className="flex items-center gap-1 text-[10px] font-semibold text-amber-900"><Stethoscope aria-hidden="true" className="size-3" />Catatan klinis dokter</p>
            <p className="mt-0.5 text-[11px] text-amber-950">{order.catatan}</p>
          </div>
        )}
      </section>

      <section aria-labelledby="ringkas-pemeriksaan" className="rounded-xl bg-white p-3.5 shadow-xs ring-1 ring-slate-200">
        <h3 id="ringkas-pemeriksaan" className="flex items-center justify-between text-xs font-semibold text-slate-900">
          Pemeriksaan <span className="text-[11px] font-normal text-muted-foreground tabular-nums">{order.items.length}</span>
        </h3>
        <ul className="mt-2 divide-y divide-slate-100">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-2 py-1.5 text-[11px]">
              <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", (KATEGORI_CFG[i.kategori] ?? KATEGORI_CFG["Kimia Klinik"]).dot)} />
              <span className="min-w-0 flex-1 truncate text-slate-800">{i.nama}</span>
              <span className="shrink-0 text-[10px] text-muted-foreground">{i.kategori}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ringkas-status" className="rounded-xl bg-white p-3.5 shadow-xs ring-1 ring-slate-200">
        <h3 id="ringkas-status" className="text-xs font-semibold text-slate-900">Status hasil</h3>
        <ul className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
          <li className="flex items-center gap-1.5"><span className="rounded-full bg-emerald-50 px-1.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200 ring-inset">Normal</span>dalam rujukan</li>
          <li className="flex items-center gap-1.5"><span className="rounded-full bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-900 ring-1 ring-amber-200 ring-inset">Tinggi</span>di atas</li>
          <li className="flex items-center gap-1.5"><span className="rounded-full bg-sky-50 px-1.5 text-[10px] font-semibold text-sky-800 ring-1 ring-sky-200 ring-inset">Rendah</span>di bawah</li>
          <li className="flex items-center gap-1.5"><span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white">Kritis</span>lapor</li>
        </ul>
        <p className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-rose-50/70 px-2.5 py-2 text-[11px] text-rose-900 ring-1 ring-rose-200 ring-inset">
          <Siren aria-hidden="true" className="mt-px size-3.5 shrink-0 text-rose-600" />
          Nilai kritis dilaporkan segera ke dokter atau perawat penanggung jawab pasien dan dicatat siapa penerimanya.
        </p>
      </section>
    </aside>
  );
}
