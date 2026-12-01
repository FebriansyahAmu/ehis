"use client";

// Tabel sesi stok opname (terbaru dulu, urutan server). Nomor opname = tautan ke ruang hitung
// (/ehis-inventory/opname/:id); klik area baris lain juga membuka (peningkat mouse — keyboard memakai
// tautan). Kolom progres & selisih dihitung dari baris hitung tiap sesi.
// Wadah sempit (container query @max-3xl): header disembunyikan, baris jadi kartu berlabel (data-label).
// Komponen shadcn: Badge (BadgeNada).

import { useId, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeNada, Meter } from "@/components/bpjs/shared/vclaimUi";
import type { OpnameDTO } from "@/lib/api/inventory/opname";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal } from "../beranda/berandaShared";
import { STATUS_OPNAME, hrefSesi, ringkasHitung } from "./opnameShared";

const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
const KOLOM = ["No. opname", "Lokasi", "Tanggal", "Progres hitung", "Selisih", "Status", "Petugas"] as const;

export default function TabelSesi({ rows, caption }: { rows: OpnameDTO[]; caption: string }) {
  const id = useId();
  const router = useRouter();

  return (
    <div className="@container">
      <div
        role="region"
        tabIndex={0}
        aria-labelledby={`${id}-caption`}
        className="relative max-h-[min(40rem,70dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
          <caption id={`${id}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead className="sticky top-0 z-10 bg-white @max-3xl:hidden">
            <tr>
              {KOLOM.map((k) => (
                <th key={k} scope="col" className="border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground">
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
            {rows.map((s) => {
              const r = ringkasHitung(s.lines);
              const st = STATUS_OPNAME[s.status];
              const href = hrefSesi(s.id);
              const klik = (e: MouseEvent<HTMLTableRowElement>) => {
                if ((e.target as HTMLElement).closest("a, button")) return;
                router.push(href);
              };
              return (
                <tr
                  key={s.id}
                  onClick={klik}
                  className={cn(
                    "group cursor-pointer transition-colors hover:bg-slate-50/80",
                    "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
                  )}
                >
                  <th scope="row" className={cn(SEL, "font-normal whitespace-nowrap @max-3xl:col-span-2 @max-3xl:before:hidden")}>
                    <Link
                      href={href}
                      className="text-xs font-semibold tabular-nums outline-none hover:text-emerald-800 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                    >
                      {s.noDokumen}
                    </Link>
                  </th>
                  <td data-label="Lokasi" className={cn(SEL, "@max-3xl:col-span-2")}>
                    {s.locationNama}
                  </td>
                  <td data-label="Tanggal" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
                    <time dateTime={s.tanggal}>{fmtTanggal(s.tanggal)}</time>
                  </td>
                  <td data-label="Progres hitung" className={SEL}>
                    <span className="flex items-center gap-2">
                      <Meter
                        value={r.terhitung}
                        max={Math.max(r.total, 1)}
                        tone={r.terhitung === r.total ? "emerald" : "amber"}
                        label={`${r.terhitung} dari ${r.total} barang terhitung`}
                        className="w-20"
                      />
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {angka(r.terhitung)}/{angka(r.total)}
                      </span>
                    </span>
                  </td>
                  <td data-label="Selisih" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
                    {r.terhitung === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : r.selisih === 0 ? (
                      <span className="text-muted-foreground">Tidak ada</span>
                    ) : (
                      <span>
                        {angka(r.selisih)} barang{" "}
                        <span className="text-[11px]">
                          (<span className="text-emerald-700">+{angka(r.naik)}</span> / <span className="text-rose-700">−{angka(r.turun)}</span>)
                        </span>
                      </span>
                    )}
                  </td>
                  <td data-label="Status" className={SEL}>
                    <BadgeNada tone={st.tone} titik>
                      {st.label}
                    </BadgeNada>
                  </td>
                  <td data-label="Petugas" className={cn(SEL, "text-muted-foreground")}>
                    {s.petugas}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
