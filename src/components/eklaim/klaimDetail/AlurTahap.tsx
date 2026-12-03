"use client";

// Alur klaim E-Klaim 5.10 sebagai langkah berurutan (C-SM): data klaim → grouping iDRG → final iDRG →
// import + grouping INA-CBG → final INA-CBG → final klaim → terkirim. Tiap klaim WAJIB melewati iDRG
// lalu INA-CBG — tarif yang dibayar saat ini masih INA-CBG.
// • <ol> + aria-current="step" pada langkah berjalan; status tiap langkah juga ditulis sebagai teks
//   tersembunyi (bukan warna/ikon saja).
// • Wadah sempit → langkah bertumpuk vertikal (container query).

import { Check } from "lucide-react";
import { KLAIM_TAHAP, type KlaimDetailDTO, type KlaimTahap } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { STATUS_BPJS_INFO, TAHAP_INFO } from "../shared/klaimLabel";

const idx = (t: KlaimTahap) => KLAIM_TAHAP.indexOf(t);

interface Langkah {
  label: string;
  /** Langkah selesai bila indeks tahap klaim ≥ nilai ini. */
  selesaiMulai: number;
  ket: (k: KlaimDetailDTO) => string | null;
}

const LANGKAH: Langkah[] = [
  { label: "Data klaim", selesaiMulai: 0, ket: (k) => (k.basi.ya ? "Data EHIS berubah" : "Terkirim ke E-Klaim") },
  { label: "Grouping iDRG", selesaiMulai: idx("IdrgGrouped"), ket: (k) => k.idrg?.kode ?? "Koding iDRG" },
  { label: "Final iDRG", selesaiMulai: idx("IdrgFinal"), ket: () => null },
  { label: "Grouping INA-CBG", selesaiMulai: idx("InacbgGrouped"), ket: (k) => k.inacbg?.kode ?? "Import & koding ulang" },
  { label: "Final INA-CBG", selesaiMulai: idx("InacbgFinal"), ket: () => null },
  { label: "Final klaim", selesaiMulai: idx("Final"), ket: () => null },
  { label: "Terkirim", selesaiMulai: idx("Terkirim"), ket: (k) => (k.statusBpjs ? STATUS_BPJS_INFO[k.statusBpjs].label : null) },
];

export default function AlurTahap({ klaim }: { klaim: KlaimDetailDTO }) {
  const i = idx(klaim.tahap);
  const berjalan = LANGKAH.findIndex((l) => i < l.selesaiMulai);
  const bermasalah = (n: number) =>
    n === berjalan && ((n === 1 && klaim.idrg && !klaim.idrg.valid) || (n === 3 && klaim.inacbg && !klaim.inacbg.valid));

  return (
    <div className="@container flex flex-col gap-2">
      <ol aria-label="Alur klaim" className="grid grid-cols-1 gap-1 @2xl:grid-cols-7 @2xl:gap-0">
        {LANGKAH.map((l, n) => {
          const selesai = i >= l.selesaiMulai;
          const aktif = n === berjalan;
          const masalah = bermasalah(n);
          const ket = selesai || aktif ? l.ket(klaim) : null;
          return (
            <li
              key={l.label}
              aria-current={aktif ? "step" : undefined}
              className="relative flex items-start gap-2 @2xl:flex-col @2xl:items-center @2xl:gap-1.5 @2xl:px-1 @2xl:text-center"
            >
              {/* Garis penghubung antar langkah (dekoratif). */}
              {n > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute hidden @2xl:block @2xl:top-3 @2xl:right-1/2 @2xl:left-[-50%] @2xl:h-0.5 @2xl:-translate-y-1/2",
                    selesai || aktif ? "bg-teal-500" : "bg-slate-200",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                  selesai && "bg-teal-600 text-white",
                  aktif && !masalah && "bg-white text-teal-800 ring-2 ring-teal-600",
                  masalah && "bg-white text-rose-700 ring-2 ring-rose-500",
                  !selesai && !aktif && "bg-slate-100 text-slate-500",
                )}
              >
                {selesai ? <Check className="size-3.5" /> : n + 1}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 pt-0.5 @2xl:pt-0">
                <span className={cn("text-xs", aktif ? "font-semibold text-foreground" : selesai ? "font-medium" : "text-muted-foreground")}>
                  {l.label}
                  <span className="sr-only">
                    {selesai ? " — selesai" : aktif ? (masalah ? " — berjalan, tidak bisa di-grouping" : " — berjalan") : " — belum"}
                  </span>
                </span>
                {ket && (
                  <span className={cn("text-[11px] tabular-nums", masalah ? "text-rose-800" : "text-muted-foreground")}>
                    {masalah ? `${ket} · tak bisa di-grouping` : ket}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {klaim.tahap !== "Terkirim" && (
        <p className="text-[11px] text-muted-foreground">
          Langkah berikutnya: <span className="font-medium text-foreground">{TAHAP_INFO[klaim.tahap].berikutnya}</span>
        </p>
      )}
    </div>
  );
}
