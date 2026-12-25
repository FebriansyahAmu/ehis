"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";

export function PenandaLangkah<L extends string>({
  id, nama, langkah, label, aktifIdx, terkunci, onKe,
}: {
  id: string;
  nama: string;
  langkah: readonly L[];
  label: Record<L, string>;
  aktifIdx: number;
  terkunci: boolean;
  onKe: (l: L) => void;
}) {
  return (
    <nav aria-label={nama}>
      <ol className="flex flex-wrap items-center gap-1.5 pt-1">
        {langkah.map((l, n) => {
          const selesai = n < aktifIdx;
          const aktif = n === aktifIdx;
          const isi = (
            <>
              {aktif && (
                <motion.span
                  layoutId={`${id}-langkah-aktif`}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-emerald-600"
                  transition={{ type: "spring", bounce: 0.18, duration: 0.45 }}
                />
              )}
              <span className="relative inline-flex items-center gap-1">
                {selesai ? <Check aria-hidden="true" className="size-3" /> : <span aria-hidden="true" className="tabular-nums">{n + 1}</span>}
                {label[l]}
                {selesai && <span className="sr-only"> (selesai)</span>}
              </span>
            </>
          );
          const kelas = cn(
            "relative inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors duration-300",
            aktif ? "text-white" : selesai ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600",
          );
          return (
            <li key={l} aria-current={aktif ? "step" : undefined} className="flex items-center gap-1.5">
              {n > 0 && (
                <span aria-hidden="true" className={cn("h-px w-3 transition-colors duration-300", n <= aktifIdx ? "bg-emerald-400" : "bg-slate-300")} />
              )}
              {selesai && !terkunci ? (
                <button
                  type="button"
                  onClick={() => onKe(l)}
                  className={cn(kelas, SENTUH, "hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600")}
                >
                  {isi}
                </button>
              ) : (
                <span className={kelas}>{isi}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
