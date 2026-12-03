"use client";

// Hasil grouping iDRG (C-A07/C-A08) — kartu teratas ruang kerja: kode DRG, MDC, cost weight, tarif iDRG
// (informasi uji coba; yang dibayar masih INA-CBG), keputusan top-up, lalu final / re-edit.
// • Belum di-grouping → arahan sesuai keadaan (belum ada diagnosa / belum disimpan / siap grouping).
// • Ungroupable (36…) → kotak rose + saran perbaikan dari pra-cek yang kodenya sama.
// • Top-up stage 1 belum diputuskan → kotak amber + "Pilih top-up" (final ditolak sampai diputuskan).
// • Final iDRG hanya bila: koding tersimpan, hasil valid, top-up diputuskan, data klaim tidak basi —
//   alasan yang menghalangi ditulis di bawah tombol (aria-describedby), bukan tombol mati tanpa alasan.
// • Riwayat grouping (append-only, C-S04) di Collapsible.
// Komponen shadcn: Card · Button · Collapsible · Spinner · Badge (BadgeNada).

import { useId } from "react";
import { BadgeCheck, ChevronDown, Layers, ListChecks, Lock, PencilLine, RefreshCw, Sparkles, XCircle, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import type { TemuanPraCek } from "@/lib/eklaim/praCekIdrg";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { KELAS_GALAT_INFO, angka, rp, waktu } from "../shared/klaimLabel";
import { BadgeNada, KARTU } from "../shared/klaimUi";
import { TAHAP_KODING_IDRG, TAHAP_REEDIT_IDRG, runIdrg, runTerakhir, stage1Terakhir, topupMenunggu } from "./kodingDraft";

export type ProsesGrouping = "grouping" | "topup" | "final" | "reedit" | null;

export default function HasilGroupingIdrg({
  klaim,
  dirty,
  temuan,
  izinUbah,
  proses,
  sorot,
  onGrouping,
  onTopup,
  onFinal,
  onReedit,
}: {
  klaim: KlaimDetailDTO;
  dirty: boolean;
  temuan: TemuanPraCek[];
  izinUbah: boolean;
  proses: ProsesGrouping | "simpan" | "simpan_grouping" | "kirim_ulang";
  /** Sorot sebentar sesudah grouping / final. */
  sorot: "grouping" | "final" | null;
  onGrouping: () => void;
  onTopup: () => void;
  onFinal: () => void;
  onReedit: () => void;
}) {
  const id = useId();
  const hasil = klaim.idrg;
  const run = runTerakhir(klaim);
  const s1 = stage1Terakhir(klaim);
  const menunggu = topupMenunggu(klaim);
  const tahapKoding = TAHAP_KODING_IDRG.includes(klaim.tahap);
  const bisaReedit = izinUbah && TAHAP_REEDIT_IDRG.includes(klaim.tahap);
  const adaDxTersimpan = klaim.koding.some((i) => i.sistem === "idrg" && i.jenis === "dx");
  const sibuk = proses !== null;
  const bisaGrouping = izinUbah && tahapKoding && !dirty && adaDxTersimpan;

  const dipilih = run?.stage === 2 && s1 ? s1.opsi.filter((o) => run.pilihan.includes(o.kode)) : [];
  const tarifDasar = s1?.tarif ?? hasil?.tarif ?? 0;

  const penghalang: string[] = [];
  if (hasil && tahapKoding) {
    if (dirty) penghalang.push("Simpan perubahan koding lalu grouping ulang.");
    if (!hasil.valid) penghalang.push("Hasil tidak bisa di-grouping — perbaiki koding lalu grouping ulang.");
    if (menunggu) penghalang.push("Putuskan opsi top-up dulu (pilih atau tolak semua).");
    if (klaim.basi.ya) penghalang.push("Data EHIS berubah — kirim ulang data klaim dulu.");
  }
  const bisaFinal = izinUbah && tahapKoding && hasil !== null && penghalang.length === 0;
  const saranUngroupable = hasil && !hasil.valid ? (temuan.find((t) => t.kode === hasil.kode)?.saran ?? KELAS_GALAT_INFO.grouping.saran) : null;

  const tombolGrouping = (label: string, varian: "default" | "outline") => (
    <Button
      type="button"
      size={varian === "default" ? "sm" : "xs"}
      variant={varian}
      onClick={() => !sibuk && onGrouping()}
      aria-disabled={sibuk || undefined}
      className={cn("aria-disabled:cursor-wait aria-disabled:opacity-70", varian === "default" ? "h-7 text-xs" : "bg-white")}
    >
      {proses === "grouping" ? <Spinner className="size-3" aria-hidden="true" /> : varian === "default" ? <Zap aria-hidden="true" className="size-3.5" /> : <RefreshCw aria-hidden="true" />}
      {proses === "grouping" ? "Grouping…" : label}
    </Button>
  );

  return (
    <Card
      className={cn(
        KARTU,
        "transition-shadow duration-700",
        sorot === "grouping" && "ring-2 ring-teal-300",
        sorot === "final" && "ring-2 ring-emerald-300",
      )}
    >
      <section aria-labelledby={id} aria-busy={proses === "grouping" || undefined} className="flex flex-col gap-3 px-4 py-3.5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
            <Layers className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 basis-48">
            <h2 id={id} className="text-sm font-semibold">
              Grouping iDRG
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {run ? (
                <>
                  {run.logicVersion} · stage {run.stage} · <time dateTime={run.at}>{waktu(run.at)}</time> · {run.oleh}
                </>
              ) : (
                "Belum pernah di-grouping"
              )}
            </p>
          </div>
          {hasil &&
            (hasil.final ? (
              <BadgeNada tone="emerald" titik>
                Final iDRG
              </BadgeNada>
            ) : hasil.valid ? (
              <BadgeNada tone="sky" titik>
                Belum final
              </BadgeNada>
            ) : (
              <BadgeNada tone="rose" titik>
                Tidak bisa di-grouping
              </BadgeNada>
            ))}
        </header>

        {!hasil ? (
          <div className="flex flex-col items-start gap-2.5 rounded-xl border border-dashed border-slate-200 px-4 py-4 sm:flex-row sm:items-center">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Sparkles className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium">Belum ada hasil grouping</p>
              <p className="text-[11px] text-muted-foreground">
                {!adaDxTersimpan && !dirty
                  ? "Tambahkan minimal satu diagnosa (diagnosa pertama = utama), simpan, lalu jalankan grouping."
                  : dirty
                    ? "Koding berubah — pakai Simpan & grouping di bilah bawah kartu koding."
                    : "Koding tersimpan. Jalankan grouping untuk mendapat kode DRG dan tarif iDRG."}
              </p>
            </div>
            {bisaGrouping && tombolGrouping("Jalankan grouping", "default")}
          </div>
        ) : (
          <>
            <div className={cn("@container transition-opacity", dirty && tahapKoding && "opacity-60")}>
              <div className="grid gap-2 @xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <div className={cn("flex min-w-0 flex-col gap-1 rounded-xl px-3.5 py-3", hasil.valid ? "bg-teal-50/70" : "bg-rose-50")}>
                  <span className="text-[11px] text-muted-foreground">Kode iDRG</span>
                  <span className={cn("text-2xl leading-tight font-semibold tracking-tight tabular-nums", hasil.valid ? "text-teal-950" : "text-rose-900")}>
                    {hasil.kode}
                  </span>
                  <span className="text-xs text-foreground/80">{hasil.deskripsi}</span>
                  {run && (
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {run.mdc && <BadgeNada tone="slate">MDC {run.mdc}</BadgeNada>}
                      {run.costWeight !== null && (
                        <BadgeNada tone="slate" className="tabular-nums">
                          CW {run.costWeight.toLocaleString("id-ID", { minimumFractionDigits: 2 })}
                        </BadgeNada>
                      )}
                    </span>
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-slate-50 px-3.5 py-3">
                  <span className="text-[11px] text-muted-foreground">Tarif iDRG</span>
                  <span className="text-lg leading-tight font-semibold tabular-nums">{hasil.valid ? rp(hasil.tarif) : "—"}</span>
                  {hasil.valid && dipilih.length > 0 && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {rp(tarifDasar)} + top-up {rp(dipilih.reduce((a, o) => a + o.tarif, 0))}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground tabular-nums">Tarif RS {rp(klaim.tarifRsBruto)}</span>
                  <span className="mt-auto pt-1 text-[10px] text-muted-foreground">Informasi uji coba — yang dibayar masih tarif INA-CBG</span>
                </div>
              </div>
            </div>

            {dirty && tahapKoding && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                Koding diubah sesudah grouping — hasil di atas dari koding tersimpan sebelumnya. Simpan &amp; grouping ulang.
              </p>
            )}

            {saranUngroupable && (
              <div className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2.5 text-rose-950">
                <XCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-rose-600" />
                <div className="flex flex-col gap-0.5 text-[11px]">
                  <p className="text-xs font-semibold">Final iDRG ditolak untuk hasil 36…</p>
                  <p>{saranUngroupable}</p>
                </div>
              </div>
            )}

            {s1 && s1.opsi.length > 0 && hasil.valid && (
              <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2.5", menunggu ? "bg-amber-50 text-amber-950" : "bg-slate-50")}>
                <ListChecks aria-hidden="true" className={cn("size-3.5 shrink-0", menunggu ? "text-amber-600" : "text-slate-500")} />
                <div className="min-w-0 flex-1 basis-56 text-[11px]">
                  {menunggu ? (
                    <>
                      <p className="text-xs font-semibold">{angka(s1.opsi.length)} opsi top-up menunggu keputusan</p>
                      <p>Pilih yang sesuai layanan, atau tolak semua. Final iDRG menunggu keputusan ini.</p>
                    </>
                  ) : dipilih.length > 0 ? (
                    <p>
                      <span className="font-semibold">Top-up dipilih:</span>{" "}
                      {dipilih.map((o) => `${o.kode} ${o.deskripsi.toLowerCase()} (+${rp(o.tarif)})`).join(" · ")}
                    </p>
                  ) : (
                    <p>
                      <span className="font-semibold">Semua opsi top-up ditolak</span> ({angka(s1.opsi.length)} opsi).
                    </p>
                  )}
                </div>
                {izinUbah && tahapKoding && !dirty && (
                  <Button
                    type="button"
                    size="xs"
                    variant={menunggu ? "default" : "ghost"}
                    onClick={() => !sibuk && onTopup()}
                    aria-disabled={sibuk || undefined}
                    className={cn("aria-disabled:opacity-70", menunggu ? "bg-amber-600 text-white hover:bg-amber-700" : "text-teal-800")}
                  >
                    {proses === "topup" && <Spinner className="size-3" aria-hidden="true" />}
                    {menunggu ? "Pilih top-up" : "Ubah pilihan"}
                  </Button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              {runIdrg(klaim).length > 0 && (
                <Collapsible className="order-last w-full">
                  <CollapsibleTrigger className="group/rw flex items-center gap-1.5 rounded text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600">
                    <ChevronDown aria-hidden="true" className="size-3 transition-transform group-data-[state=open]/rw:rotate-180" />
                    Riwayat grouping <span className="tabular-nums">({angka(runIdrg(klaim).length)})</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <ol className="mt-2 flex flex-col gap-1">
                      {[...runIdrg(klaim)].reverse().map((r) => (
                        <li key={r.id} className="flex flex-wrap items-baseline gap-x-2 rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] tabular-nums">
                          <span className="font-medium">Stage {r.stage}</span>
                          <span className={cn("font-semibold", !r.valid && "text-rose-800")}>{r.kode}</span>
                          <span>{r.valid ? rp(r.tarif) : "ungroupable"}</span>
                          {r.stage === 2 && <span className="text-muted-foreground">{r.pilihan.length ? `top-up ${r.pilihan.join(", ")}` : "tolak semua top-up"}</span>}
                          <span className="ml-auto text-muted-foreground">
                            {r.oleh} · <time dateTime={r.at}>{waktu(r.at)}</time>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </CollapsibleContent>
                </Collapsible>
              )}

              {izinUbah && tahapKoding && !dirty && tombolGrouping("Grouping ulang", "outline")}

              <span className="ml-auto flex flex-wrap items-center justify-end gap-2">
                {tahapKoding && izinUbah && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => bisaFinal && !sibuk && onFinal()}
                    aria-disabled={!bisaFinal || sibuk || undefined}
                    aria-describedby={penghalang.length > 0 ? `${id}-penghalang` : undefined}
                    className="h-7 bg-emerald-600 text-xs text-white hover:bg-emerald-700 aria-disabled:cursor-not-allowed aria-disabled:bg-slate-200 aria-disabled:text-slate-500"
                  >
                    {proses === "final" ? <Spinner className="size-3" aria-hidden="true" /> : <BadgeCheck aria-hidden="true" className="size-3.5" />}
                    Final iDRG
                  </Button>
                )}
                {bisaReedit && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => !sibuk && onReedit()}
                    aria-disabled={sibuk || undefined}
                    className="bg-white aria-disabled:opacity-70"
                  >
                    {proses === "reedit" ? <Spinner className="size-3" aria-hidden="true" /> : <PencilLine aria-hidden="true" />}
                    Re-edit iDRG
                  </Button>
                )}
              </span>

              {penghalang.length > 0 && izinUbah && (
                <ul id={`${id}-penghalang`} className="w-full text-right text-[11px] text-muted-foreground">
                  {penghalang.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}

              {hasil.final && (
                <p className="flex w-full items-start gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-950">
                  <Lock aria-hidden="true" className="mt-px size-3 shrink-0 text-emerald-700" />
                  iDRG terkunci. Langkah berikutnya: import koding ke INA-CBG lalu grouping INA-CBG — tarif yang dibayar
                  ditentukan di sana.
                </p>
              )}
            </div>
          </>
        )}
      </section>
    </Card>
  );
}
