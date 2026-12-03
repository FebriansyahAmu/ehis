"use client";

// Tabel "Belum diklaim" (C-A01): kunjungan JKN ber-SEP yang belum punya klaim di E-Klaim.
// • Semantik tabel: caption = nama wilayah gulir, nama pasien = row header, th scope=col.
// • Wadah sempit (container query @max-3xl): header disembunyikan, baris jadi kartu dengan label per
//   sel dari data-label (::before) — sama dengan tabel Inventory.
// • "Buat klaim" hanya aktif bila semua syarat pembuatan lolos; bila belum, tombol tetap terfokus
//   (aria-disabled) dan alasannya dibaca dari ringkasan kesiapan di baris yang sama.
// Komponen shadcn: Button · Popover (KesiapanRingkas) · Badge.

import { useId } from "react";
import { FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { cn } from "@/lib/ui/utils";
import type { KandidatDTO } from "@/lib/schemas/eklaim/klaim";
import { lamaRawat, rpRingkas, tglPendek } from "../shared/klaimLabel";
import { EpisodeRangkai, JenisRawatBadge, KesiapanRingkas, Tenggat } from "../shared/klaimUi";

export const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-top group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
export const TH = "sticky top-0 z-10 border-b border-slate-100 bg-white px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground";
export const BARIS = cn(
  "group transition-colors hover:bg-slate-50/80",
  "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
);

export function Pelayanan({ masukAt, pulangAt, dpjp }: { masukAt: string; pulangAt: string | null; dpjp: string | null }) {
  const los = lamaRawat(masukAt, pulangAt);
  return (
    <span className="flex flex-col gap-0.5">
      <span className="tabular-nums">
        {tglPendek(masukAt)} – {pulangAt ? tglPendek(pulangAt) : <span className="text-amber-800">masih dirawat</span>}
        {los !== null && <span className="text-muted-foreground"> · {los} hari</span>}
      </span>
      {dpjp && <span className="truncate text-[11px] text-muted-foreground">{dpjp}</span>}
    </span>
  );
}

export default function TabelKandidat({
  rows,
  caption,
  onBuat,
  bolehBuat,
}: {
  rows: KandidatDTO[];
  caption: string;
  onBuat: (k: KandidatDTO) => void;
  bolehBuat: boolean;
}) {
  const id = useId();
  return (
    <div className="@container">
      <div
        role="region"
        tabIndex={0}
        aria-labelledby={`${id}-caption`}
        className="relative max-h-[min(44rem,72dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
          <caption id={`${id}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead className="@max-3xl:hidden">
            <tr>
              <th scope="col" className={TH}>Pasien</th>
              <th scope="col" className={TH}>SEP</th>
              <th scope="col" className={TH}>Pelayanan</th>
              <th scope="col" className={cn(TH, "text-right")}>Tarif RS</th>
              <th scope="col" className={TH}>Kesiapan</th>
              <th scope="col" className={TH}>Tenggat</th>
              {bolehBuat && (
                <th scope="col" className={cn(TH, "text-right")}>
                  <span className="sr-only">Aksi</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
            {rows.map((k) => (
              <tr key={k.kunjunganId} className={BARIS}>
                <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-xs font-semibold">{k.pasien.nama}</span>
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
                      RM {k.pasien.noRm}
                      <span aria-hidden="true">·</span>
                      {k.pasien.gender === "L" ? "L" : "P"}
                      {k.pasien.umurTahun !== null ? `, ${k.pasien.umurTahun} th` : ", umur ?"}
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <JenisRawatBadge jenis={k.jenisRawat} />
                      <EpisodeRangkai episode={k.episode} />
                    </span>
                  </span>
                </th>
                <td data-label="SEP" className={SEL}>
                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                    {k.noSep}
                    <CopyValueButton value={k.noSep} label={`No. SEP ${k.pasien.nama}`} />
                  </span>
                  <span className="block text-[11px] text-muted-foreground tabular-nums">Kartu {k.pasien.noKartuMasked}</span>
                </td>
                <td data-label="Pelayanan" className={SEL}>
                  <Pelayanan masukAt={k.masukAt} pulangAt={k.pulangAt} dpjp={k.dpjp} />
                </td>
                <td data-label="Tarif RS" className={cn(SEL, "text-right whitespace-nowrap tabular-nums @max-3xl:text-left")}>
                  {rpRingkas(k.tarifRsBruto)}
                </td>
                <td data-label="Kesiapan" className={SEL}>
                  <KesiapanRingkas kesiapan={k.kesiapan} nama={k.pasien.nama} />
                </td>
                <td data-label="Tenggat" className={SEL}>
                  <Tenggat tenggat={k.tenggat} />
                </td>
                {bolehBuat && (
                  <td className={cn(SEL, "text-right whitespace-nowrap @max-3xl:col-span-2 @max-3xl:before:hidden")}>
                    <Button
                      type="button"
                      size="xs"
                      aria-disabled={!k.kesiapan.bisaDibuat}
                      onClick={() => k.kesiapan.bisaDibuat && onBuat(k)}
                      className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                    >
                      <FilePlus2 aria-hidden="true" />
                      Buat klaim<span className="sr-only"> {k.pasien.nama}</span>
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
