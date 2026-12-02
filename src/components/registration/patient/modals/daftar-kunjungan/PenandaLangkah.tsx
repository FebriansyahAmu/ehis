"use client";

// Penanda langkah dialog "Daftarkan kunjungan" — <ol> + aria-current="step". Langkah yang sudah
// dilewati = tombol kembali ke langkah itu. Latar langkah aktif = satu elemen bersama (framer-motion
// `layoutId`) yang meluncur antarlangkah; garis penghubung ikut berwarna saat dilewati. Ketebalan huruf
// sama di semua status → lebar pil tak berubah saat berpindah. Gerak dimatikan oleh MotionConfig
// induk bila pengguna memilih kurangi gerak.

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";
import { LANGKAH_LABEL, type LangkahDaftar } from "./config";

export function PenandaLangkah({
  id, langkah, aktifIdx, terkunci, onKe,
}: {
  /** Awalan unik per dialog (layoutId bersama). */
  id: string;
  langkah: LangkahDaftar[];
  aktifIdx: number;
  /** Selama mengirim → langkah selesai tak bisa diklik. */
  terkunci: boolean;
  onKe: (l: LangkahDaftar) => void;
}) {
  return (
    <nav aria-label="Langkah pendaftaran">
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
                {LANGKAH_LABEL[l]}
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
