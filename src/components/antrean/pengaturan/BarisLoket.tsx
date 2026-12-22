"use client";

// Satu loket: huruf struk, nama, sakelar "menerima nomor", ubah, hapus. Huruf dan nama diubah sekaligus
// di tempat; huruf yang sudah dipakai loket lain bertukar, dan itu dikatakan sebelum disimpan.

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import type { LoketRef } from "@/lib/antrean/loketMock";
import { renameLoket, setHurufLoket, setLoketTutup, usePosStore, type PosConfig } from "@/lib/antrean/posStore";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";
import { UbahNama } from "./UbahNama";

export function BarisLoket({ pos, loket, dibukaOleh, onHapus }: {
  pos: PosConfig;
  loket: LoketRef;
  /** Petugas yang sedang membuka loket ini. */
  dibukaOleh?: string;
  onHapus: () => void;
}) {
  const semua = usePosStore().flatMap((p) => p.loket);
  const { huruf, nama, tutup } = loket;

  return (
    <li className={cn("rounded-lg px-2.5 py-1.5", dibukaOleh ? "bg-emerald-50" : "bg-slate-50")}>
      <UbahNama
        nilai={nama}
        label={`nama dan huruf ${nama}`}
        huruf={{
          nilai: huruf,
          ket: (v) => {
            const lain = semua.find((l) => l.huruf === v);
            return lain ? `Bertukar dengan ${lain.nama}, yang menjadi ${huruf}.` : null;
          },
        }}
        periksa={(v) => (pos.loket.some((x) => x.kode !== loket.kode && x.nama.toLowerCase() === v.toLowerCase()) ? "Nama ini sudah dipakai loket lain di pos ini" : null)}
        onSimpan={(v, hurufBaru) => {
          renameLoket(pos.kode, loket.kode, v);
          setHurufLoket(pos.kode, loket.kode, hurufBaru);
        }}
        aksi={
          <Button variant="ghost" size="icon-xs" className={cn(SENTUH, "text-muted-foreground hover:text-rose-700")} onClick={onHapus}>
            <Trash2 aria-hidden="true" />
            <span className="sr-only">Hapus {nama}</span>
          </Button>
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md px-1 text-sm font-semibold",
              tutup ? "bg-slate-200/70 text-slate-500" : "bg-emerald-100 text-emerald-900",
            )}
          >
            {huruf}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium">{nama}</span>
            <span className="block truncate text-[11px] text-muted-foreground tabular-nums">
              {tutup ? "Tidak menerima nomor baru." : `${formatNomor(huruf, 1)}, ${formatNomor(huruf, 2)}, dst.`}
              {dibukaOleh && <span className="text-emerald-800"> Dibuka {dibukaOleh}</span>}
            </span>
          </span>
          <Switch
            checked={!tutup}
            onCheckedChange={(v) => setLoketTutup(pos.kode, loket.kode, !v)}
            aria-label={`${nama} menerima nomor dari anjungan`}
            className={cn(SENTUH, "mr-2")}
          />
        </span>
      </UbahNama>
    </li>
  );
}
