"use client";

// Peringatan keselamatan sebelum menelaah: alergi pasien (dicocokkan ke nama obat di resep) dan obat
// high-alert. Tanpa animasi berulang — sorotan cukup lewat warna lembut + ikon + teks.

import { AlertTriangle, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Badge } from "@/components/ui/badge";
import type { AllergiPasien, FarmasiOrder, TingkatAlergi } from "@/components/farmasi/farmasiShared";

const TINGKAT_BADGE: Record<TingkatAlergi, string> = {
  Berat:  "bg-rose-50 text-rose-800 ring-rose-200",
  Sedang: "bg-amber-50 text-amber-800 ring-amber-200",
  Ringan: "bg-slate-100 text-slate-700 ring-slate-300",
};

export function alergiCocok(alergen: string, namaObat: string): boolean {
  const a = alergen.toLowerCase();
  const n = namaObat.toLowerCase();
  return n.includes(a) || a.includes(n.split(" ")[0]);
}

export default function PeringatanTelaah({ order }: { order: FarmasiOrder }) {
  const alergi: AllergiPasien[] = order.alergiPasien ?? [];
  const ham = order.items.filter((i) => i.isHAM);
  const cocok = alergi.flatMap((a) =>
    order.items.filter((i) => alergiCocok(a.alergen, i.namaObat)).map((i) => ({ a, obat: i.namaObat })),
  );
  if (alergi.length === 0 && ham.length === 0) return null;

  return (
    <div className="grid gap-3 @3xl:grid-cols-2">
      {alergi.length > 0 && (
        <div
          role={cocok.length > 0 ? "alert" : undefined}
          className={cn(
            "rounded-xl border px-4 py-3",
            cocok.length > 0 ? "border-rose-200 bg-rose-50/70" : "border-slate-200 bg-white",
          )}
        >
          <p className={cn("flex items-center gap-2 text-xs font-semibold", cocok.length > 0 ? "text-rose-900" : "text-slate-800")}>
            <ShieldAlert aria-hidden="true" className={cn("size-4", cocok.length > 0 ? "text-rose-600" : "text-slate-500")} />
            {cocok.length > 0
              ? `${cocok.length} obat cocok dengan alergi pasien`
              : `Riwayat alergi pasien (${alergi.length})`}
          </p>
          {cocok.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 pl-6 text-xs text-rose-900">
              {cocok.map(({ a, obat }) => (
                <li key={`${a.alergen}-${obat}`}>
                  <span className="font-semibold">{obat}</span> — alergi {a.alergen} ({a.reaksi.toLowerCase()})
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-2 flex flex-wrap gap-1.5 pl-6" aria-label="Daftar alergi">
            {alergi.map((a) => (
              <li key={a.alergen}>
                <Badge className={cn("h-5 gap-1 rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset", TINGKAT_BADGE[a.tingkat])} title={a.reaksi}>
                  {a.alergen} · {a.tingkat}
                </Badge>
              </li>
            ))}
          </ul>
          {cocok.length > 0 && (
            <p className="mt-2 pl-6 text-[11px] text-rose-800">Konfirmasi ke dokter penulis sebelum menyetujui resep.</p>
          )}
        </div>
      )}

      {ham.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <AlertTriangle aria-hidden="true" className="size-4 text-amber-600" />
            {ham.length} obat high-alert
          </p>
          <p className="mt-1 pl-6 text-xs text-amber-900">
            {ham.map((i) => i.namaObat).join(" · ")}
          </p>
          <p className="mt-1.5 pl-6 text-[11px] text-amber-800">
            Periksa dosis, kadar & rute dua kali; saat penyerahan lakukan verifikasi ganda.
          </p>
        </div>
      )}
    </div>
  );
}
