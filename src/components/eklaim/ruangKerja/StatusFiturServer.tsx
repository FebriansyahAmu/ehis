"use client";

// Banner sumber server di ruang kerja klaim. Ruang kerja dibuka bertahap mengikuti FITUR_SERVER di klien API:
// fitur yang sudah lewat server tampil sebagai chip emerald, yang menyusul sebagai chip slate bergaris putus.
// Konektor tiruan (EKLAIM_MODE=mock) disebut terang supaya kode & tarif tidak dikira hasil E-Klaim nyata.
// Lebar wadah menentukan tata letak (container query): sempit → dua daftar bertumpuk, lebar → berdampingan.

import { useId } from "react";
import { CheckCircle2, Clock3, Server } from "lucide-react";
import { LABEL_FITUR, fiturTersedia, type FiturRuangKerja } from "@/lib/api/eklaim/klaim";
import type { ModeKonektor } from "@/lib/schemas/eklaim/klaim";
import { BadgeNada } from "../shared/klaimUi";

/** Bagian ruang kerja yang lewat server sejak backend Board. */
const DASAR = ["data klaim", "tarif RS", "kirim ulang data"];
const URUTAN: FiturRuangKerja[] = ["kodingIdrg", "groupingIdrg", "inacbg", "sitb", "finalKlaim", "cetak", "catatan", "berkas"];

function Daftar({ judul, isi, tersedia }: { judul: string; isi: string[]; tersedia: boolean }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <span id={id} className="text-[11px] text-muted-foreground">
        {judul}
      </span>
      <ul aria-labelledby={id} className="flex min-w-0 flex-wrap gap-1.5">
        {isi.map((t) => (
          <li key={t}>
            {tersedia ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900 ring-1 ring-emerald-200/70">
                <CheckCircle2 aria-hidden="true" className="size-3 text-emerald-600" />
                {t}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-2 py-0.5 text-[11px] text-slate-600">
                <Clock3 aria-hidden="true" className="size-3 text-slate-400" />
                {t}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function StatusFiturServer({ mode }: { mode: ModeKonektor | null }) {
  const tersedia = [...DASAR, ...URUTAN.filter(fiturTersedia).map((f) => LABEL_FITUR[f])];
  const menyusul = URUTAN.filter((f) => !fiturTersedia(f)).map((f) => LABEL_FITUR[f]);
  if (menyusul.length === 0 && mode !== "mock") return null;

  return (
    <div role="note" className="@container rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200/80">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <Server className="size-3.5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="font-semibold">Ruang kerja lewat server E-Klaim</span>
            {mode === "mock" && (
              <BadgeNada tone="amber" titik>
                Konektor tiruan
              </BadgeNada>
            )}
            <span className="text-muted-foreground">
              {mode === "mock" ? "Data EHIS nyata, tetapi kode & tarif dari ws.php tiruan — belum sampai ke E-Klaim." : "Fitur dibuka bertahap."}
            </span>
          </p>
          <div className="flex flex-col gap-1.5 @3xl:flex-row @3xl:gap-5">
            <Daftar judul="Sudah lewat server" isi={tersedia} tersedia />
            {menyusul.length > 0 && <Daftar judul="Menyusul" isi={menyusul} tersedia={false} />}
          </div>
        </div>
      </div>
    </div>
  );
}
