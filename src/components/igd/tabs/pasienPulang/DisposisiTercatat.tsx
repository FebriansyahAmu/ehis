"use client";

// Kartu "data kepulangan tercatat" di atas form Pasien Pulang (IGD · RI). Menjawab kerancuan
// form kosong sesudah pasien dipulangkan / sesudah Batal Selesai:
//   · terkunci — pemulangan tercatat; form tak ditampilkan (ubah lewat Batal Selesai).
//   · koreksi  — dibuka untuk koreksi; "Selesaikan kembali" mengunci ulang dengan data ini.
//                Form hanya dibuka bila petugas memilih "Ganti data kepulangan".
//   · ubah     — waktu keluar dikosongkan; form di bawah terisi dari data ini.

import { useState } from "react";
import { CheckCircle2, History, Lock, PencilLine, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import RingkasanDisposisi from "@/components/igd/selesai/RingkasanDisposisi";
import type { DisposisiDTO } from "@/components/igd/selesai/selesaiShared";

export type ModeTercatat = "terkunci" | "koreksi" | "ubah";

const NADA: Record<ModeTercatat, { wrap: string; ikon: string; judul: string; uraian: string }> = {
  terkunci: {
    wrap: "border-emerald-200 bg-emerald-50/60",
    ikon: "bg-emerald-600 text-white",
    judul: "Pemulangan tercatat",
    uraian: "Rekam medis terkunci. Untuk mengubah data ini, gunakan Batal Selesai di kanan atas.",
  },
  koreksi: {
    wrap: "border-amber-200 bg-amber-50/60",
    ikon: "bg-amber-500 text-white",
    judul: "Dibuka untuk koreksi",
    uraian:
      "Data kepulangan di bawah tetap berlaku. Sesudah koreksi selesai, tekan Selesaikan kembali — tidak perlu mengisi ulang.",
  },
  ubah: {
    wrap: "border-sky-200 bg-sky-50/60",
    ikon: "bg-sky-600 text-white",
    judul: "Data kepulangan sebelumnya",
    uraian: "Waktu keluar lama sudah dikosongkan. Form di bawah diisi dari data ini — ganti yang perlu, lalu selesaikan.",
  },
};

export default function DisposisiTercatat({
  mode,
  disposisi,
  waktuKeluar,
  ganti,
  onGanti,
  onRelock,
}: {
  mode: ModeTercatat;
  disposisi: DisposisiDTO;
  waktuKeluar: string | null;
  /** Mode koreksi: form penggantian sedang dibuka. */
  ganti?: boolean;
  onGanti?: (buka: boolean) => void;
  onRelock?: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const n = NADA[mode];
  const Ikon = mode === "terkunci" ? Lock : mode === "koreksi" ? PencilLine : History;

  async function relock() {
    if (!onRelock || busy) return;
    try {
      setBusy(true);
      await onRelock();
    } catch {
      /* toast oleh shell */
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="disposisi-tercatat-judul" className={cn("rounded-xl border p-4 shadow-xs", n.wrap)}>
      <div className="flex flex-wrap items-start gap-3">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", n.ikon)}>
          <Ikon size={15} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="disposisi-tercatat-judul" className="text-sm font-semibold text-slate-900">{n.judul}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{n.uraian}</p>
        </div>
        {mode === "koreksi" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="outline" size="xs" onClick={() => onGanti?.(!ganti)} aria-expanded={ganti}>
              {ganti ? "Batal ganti" : "Ganti data kepulangan"}
            </Button>
            {!ganti && onRelock && (
              <Button size="xs" onClick={relock} disabled={busy} className="bg-emerald-600 text-white hover:bg-emerald-700">
                {busy ? <RotateCcw className="animate-spin" /> : <CheckCircle2 />}
                {busy ? "Mengunci…" : "Selesaikan kembali"}
              </Button>
            )}
          </div>
        )}
      </div>
      <RingkasanDisposisi
        disposisi={disposisi}
        waktuKeluar={mode === "ubah" ? disposisi.waktuKeluar : waktuKeluar}
        className="mt-3 rounded-lg border border-white/70 bg-white/80 p-3 sm:grid-cols-4"
      />
    </section>
  );
}
