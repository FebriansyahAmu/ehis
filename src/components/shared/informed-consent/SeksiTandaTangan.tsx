"use client";

// Seksi 5 — Tanda tangan di layar (opsional per pihak). Yang tidak ditandatangani di layar diberi
// kolom kosong pada cetakan untuk tanda tangan basah.

import { Info, PenLine, RotateCcw, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { SENTUH, Seksi } from "./icUi";
import type { PeranTtd, TtdIc } from "./icForm";

export interface SlotTtd { peran: PeranTtd; judul: string; nama: string }

export const idTtd = (dasar: string, peran: PeranTtd) => `${dasar}-ttd-${peran}`;

export function SeksiTandaTangan({ idDasar, slot, ttd, basi, onBuka, onHapus }: {
  idDasar: string;
  slot: SlotTtd[];
  ttd: Partial<Record<PeranTtd, TtdIc>>;
  basi: readonly PeranTtd[];
  onBuka: (peran: PeranTtd) => void;
  onHapus: (peran: PeranTtd) => void;
}) {
  return (
    <Seksi nomor={5} judul="Tanda tangan" ket="Tanda tangani di layar, atau cetak formulir lalu tanda tangani di kertas.">
      <ul className="grid gap-2 @xl:grid-cols-3">
        {slot.map((s) => {
          const t = ttd[s.peran];
          const ulang = basi.includes(s.peran);
          return (
            <li key={s.peran} className={cn("flex flex-col gap-2 rounded-lg p-2.5 ring-1", ulang ? "bg-amber-50 ring-amber-300" : t ? "bg-emerald-50/50 ring-emerald-200" : "bg-white ring-slate-200")}>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">{s.judul}</p>
                <p className="truncate text-[12px] font-medium text-slate-900">{s.nama || "—"}</p>
              </div>
              <div className="flex h-16 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-slate-200">
                {t ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.data} alt={`Tanda tangan ${s.judul}`} className={cn("h-full w-full object-contain", ulang && "opacity-40")} />
                ) : (
                  <span className="text-[10.5px] text-slate-400">Belum ditandatangani</span>
                )}
              </div>
              {ulang && (
                <p id={`${idTtd(idDasar, s.peran)}-basi`} className="flex items-start gap-1 text-[11px] leading-snug text-amber-950">
                  <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
                  Isi formulir berubah sesudah ditandatangani. Tanda tangani ulang.
                </p>
              )}
              <div className="flex gap-1">
                <Button
                  type="button" size="xs" variant={t && !ulang ? "outline" : "default"}
                  id={idTtd(idDasar, s.peran)}
                  aria-describedby={ulang ? `${idTtd(idDasar, s.peran)}-basi` : undefined}
                  className={cn(SENTUH, "flex-1")} onClick={() => onBuka(s.peran)}>
                  {t ? <RotateCcw aria-hidden /> : <PenLine aria-hidden />}
                  {t ? "Ulangi" : "Tanda tangan"}
                  <span className="sr-only"> {s.judul}</span>
                </Button>
                {t && (
                  <Button type="button" size="icon-xs" variant="ghost" className={SENTUH} aria-label={`Hapus tanda tangan ${s.judul}`} onClick={() => onHapus(s.peran)}>
                    <X aria-hidden />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
        <Info aria-hidden className="mt-px size-3.5 shrink-0" />
        Formulir tetap bisa disimpan tanpa tanda tangan di layar. Sesudah disimpan, jendela cetak terbuka untuk tanda tangan basah.
      </p>
    </Seksi>
  );
}
