"use client";

// Tabel hitung fisik di ruang hitung opname.
// • Isian fisik = teks + inputMode numeric (bukan type=number), enterkeyhint "next": Enter/↓ pindah
//   ke isian baris berikutnya, ↑ ke sebelumnya (alur entri cepat dari kertas hitung / tablet gudang).
//   Tombol "=" menyalin angka sistem (tanpa selisih). scroll-margin-bottom menjaga isian yang
//   difokus tidak tertutup bilah aksi lengket di bawah.
// • Baris berselisih memunculkan isian "alasan selisih" (dikirim ke server, dipakai sebagai alasan
//   movement OPNAME saat posting).
// • Baris di-memo: mengetik di satu baris tidak merender ulang ratusan baris lain.
// • Wadah sempit (@max-3xl): header disembunyikan, baris jadi kartu berlabel (data-label).
// Komponen shadcn: Input · Button · Tooltip · Badge (BadgeNada).

import { memo, useId, type KeyboardEvent } from "react";
import { Equal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { OpnameDTO } from "@/lib/api/inventory/opname";
import { cn } from "@/lib/ui/utils";
import { angka } from "../beranda/berandaShared";
import { angkaAtauNull, fmtSelisih } from "./opnameShared";

type Baris = OpnameDTO["lines"][number];

const SEL = cn(
  "border-b border-slate-100 px-3 py-2 align-middle group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
const TH = "border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground";
const MEDAN =
  "h-8 rounded-lg border-0 bg-slate-100 text-xs shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-xs scroll-mb-24";

/** Pindah fokus ke isian hitung lain dalam tabel yang sama (Enter/↓ = berikutnya, ↑ = sebelumnya). */
function pindahFokus(e: KeyboardEvent<HTMLInputElement>) {
  if (e.nativeEvent.isComposing) return;
  const arah = e.key === "Enter" || e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  if (arah === 0) return;
  const semua = [...(e.currentTarget.closest("table")?.querySelectorAll<HTMLInputElement>("input[data-hitung]") ?? [])];
  const tujuan = semua[semua.indexOf(e.currentTarget) + arah];
  if (!tujuan) return;
  e.preventDefault();
  tujuan.focus();
  tujuan.select();
}

export default function TabelHitung({
  lines,
  nilai,
  alasan,
  editable,
  caption,
  onNilai,
  onAlasan,
}: {
  lines: readonly Baris[];
  nilai: Record<string, string>;
  alasan: Record<string, string>;
  editable: boolean;
  caption: string;
  /** Harus stabil (useCallback) agar memo baris efektif. */
  onNilai: (lineId: string, v: string) => void;
  onAlasan: (lineId: string, v: string) => void;
}) {
  const id = useId();
  return (
    <TooltipProvider delayDuration={300}>
      <div className="@container">
        <div
          role="region"
          tabIndex={0}
          aria-labelledby={`${id}-caption`}
          className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
            <caption id={`${id}-caption`} className="sr-only">
              {caption}
            </caption>
            <thead className="sticky top-0 z-10 bg-white @max-3xl:hidden">
              <tr>
                <th scope="col" className={TH}>
                  Barang
                </th>
                <th scope="col" className={cn(TH, "text-right")}>
                  Sistem
                </th>
                <th scope="col" className={cn(TH, "text-right")}>
                  Fisik
                </th>
                <th scope="col" className={cn(TH, "text-right")}>
                  Selisih
                </th>
              </tr>
            </thead>
            <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
              {lines.map((l) => (
                <BarisHitung
                  key={l.id}
                  line={l}
                  nilai={editable ? (nilai[l.id] ?? "") : l.qtyFisik === null ? "" : String(l.qtyFisik)}
                  alasan={editable ? (alasan[l.id] ?? "") : (l.alasan ?? "")}
                  editable={editable}
                  onNilai={onNilai}
                  onAlasan={onAlasan}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </TooltipProvider>
  );
}

const BarisHitung = memo(function BarisHitung({
  line: l,
  nilai,
  alasan,
  editable,
  onNilai,
  onAlasan,
}: {
  line: Baris;
  nilai: string;
  alasan: string;
  editable: boolean;
  onNilai: (lineId: string, v: string) => void;
  onAlasan: (lineId: string, v: string) => void;
}) {
  const fisik = angkaAtauNull(nilai);
  const selisih = fisik === null ? null : fisik - l.qtySistem;
  const idFisik = `hitung-${l.id}`;

  return (
    <tr
      className={cn(
        "group transition-colors",
        fisik !== null && editable && "bg-emerald-50/30",
        "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
      )}
    >
      <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-xs font-semibold">{l.nama}</span>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {l.kode} · {l.satuan}
          </span>
          {selisih !== null && selisih !== 0 && (
            editable ? (
              <span className="mt-1 flex items-center gap-1.5">
                <label htmlFor={`alasan-${l.id}`} className="shrink-0 text-[11px] text-muted-foreground">
                  Alasan
                </label>
                <Input
                  id={`alasan-${l.id}`}
                  value={alasan}
                  maxLength={200}
                  onChange={(e) => onAlasan(l.id, e.target.value)}
                  placeholder="mis. 2 ampul pecah"
                  className={cn(MEDAN, "h-7 max-w-64 text-[11px] md:text-[11px]")}
                />
              </span>
            ) : (
              alasan && <span className="mt-0.5 text-[11px] text-muted-foreground">Alasan: {alasan}</span>
            )
          )}
        </span>
      </th>
      <td data-label="Sistem" className={cn(SEL, "text-right text-muted-foreground tabular-nums @max-3xl:text-left")}>
        {angka(l.qtySistem)}
      </td>
      <td data-label="Fisik" className={cn(SEL, "text-right @max-3xl:text-left")}>
        {editable ? (
          <span className="inline-flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => onNilai(l.id, String(l.qtySistem))}
                  aria-label={`Samakan dengan sistem — ${l.nama}`}
                  className="text-muted-foreground hover:text-emerald-800"
                >
                  <Equal aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-[11px]">
                Samakan dengan sistem
              </TooltipContent>
            </Tooltip>
            <label htmlFor={idFisik} className="sr-only">
              Hitung fisik {l.nama}
            </label>
            <Input
              id={idFisik}
              data-hitung=""
              type="text"
              inputMode="numeric"
              enterKeyHint="next"
              autoComplete="off"
              value={nilai}
              onChange={(e) => onNilai(l.id, e.target.value.replace(/\D/g, ""))}
              onKeyDown={pindahFokus}
              placeholder="—"
              className={cn(MEDAN, "w-24 text-right font-semibold tabular-nums")}
            />
          </span>
        ) : (
          <span className="font-semibold tabular-nums">{fisik === null ? "—" : angka(fisik)}</span>
        )}
      </td>
      <td data-label="Selisih" className={cn(SEL, "text-right @max-3xl:text-left")}>
        {selisih === null ? (
          <span className="text-muted-foreground">
            —<span className="sr-only"> belum dihitung</span>
          </span>
        ) : (
          <BadgeNada tone={selisih === 0 ? "slate" : selisih > 0 ? "emerald" : "rose"} className="tabular-nums">
            {fmtSelisih(selisih)}
          </BadgeNada>
        )}
      </td>
    </tr>
  );
});
