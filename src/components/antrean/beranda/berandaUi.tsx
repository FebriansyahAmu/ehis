// Teks dan potongan kecil yang dipakai beberapa kartu Beranda Antrean.

import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { sebutPoli } from "@/lib/antrean/apm/tiket";
import { titikTunggu } from "@/lib/antrean/beranda/ringkasan";
import { cariLoket, type PosConfig } from "@/lib/antrean/loketAntrean";
import { poliAntrean } from "@/lib/antrean/tampil";
import type { AntreanRecord } from "@/lib/antrean/types";
import { cn } from "@/lib/ui/utils";
import { fmtDurasi, nadaTunggu } from "../board/boardShared";

/** Baris kartu yang seluruhnya satu tautan. */
export const BARIS_TAUTAN =
  "group flex-nowrap gap-3 rounded-xl px-2 py-2 hover:bg-slate-50 focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-emerald-600";

/** Tempat pasien sedang menunggu, untuk kalimat "… di Poli Jantung". */
export function tempatTunggu(rec: AntreanRecord, daftarPos: readonly PosConfig[]): string {
  const titik = titikTunggu(rec);
  if (titik === "poli") return sebutPoli(poliAntrean(rec));
  if (titik === "farmasi") return "farmasi";
  return cariLoket(daftarPos, rec.loket)?.loket.nama ?? "loket admisi";
}

/** "A-01, B-02, JAN-03 dan 2 lainnya" */
export function sebutNomor(nomor: readonly string[], maks = 3): string {
  const tampil = nomor.slice(0, maks);
  const sisa = nomor.length - tampil.length;
  return sisa > 0 ? `${tampil.join(", ")} dan ${sisa} lainnya` : new Intl.ListFormat("id-ID").format(tampil);
}

/** "3 menunggu"; angka nol diredupkan supaya yang ada isinya menonjol. */
export function JumlahMenunggu({ n }: { n: number }) {
  return (
    <p className={cn("text-[11px] tabular-nums", n === 0 && "text-muted-foreground")}>
      <span className={cn("text-sm", n > 0 && "font-semibold")}>{n}</span> menunggu
    </p>
  );
}

/** Lama tunggu; berwarna hanya sesudah 30 menit (amber) dan 60 menit (rose). */
export function LamaTunggu({ menit }: { menit: number }) {
  const nada = nadaTunggu(menit);
  const teks = (
    <>
      <span className="sr-only">terlama </span>
      {fmtDurasi(menit)}
    </>
  );
  return nada === "slate" ? (
    <span className="text-[11px] text-muted-foreground tabular-nums">{teks}</span>
  ) : (
    <BadgeNada tone={nada} className="tabular-nums">
      {teks}
    </BadgeNada>
  );
}
