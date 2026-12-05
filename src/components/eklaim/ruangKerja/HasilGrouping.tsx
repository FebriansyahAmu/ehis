"use client";

// Hasil grouping (C-A07/C-A08/C-A11) — kartu teratas tab koding iDRG & INA-CBG: kode hasil, tarif, keputusan
// opsi stage 2 (top-up iDRG / special CMG INA-CBG), lalu final / re-edit.
// • iDRG: kode DRG + MDC + cost weight; tarif iDRG = informasi uji coba (yang dibayar masih INA-CBG).
// • INA-CBG: kode CBG + tarif kelas hak = dasar pembayaran; selisih terhadap tarif RS ditampilkan sebelum
//   final (EKL-FR-D5) — hijau bila tarif menutup tarif RS, rose bila di bawahnya.
// • Belum di-grouping → arahan sesuai keadaan (belum ada diagnosa / belum disimpan / kode IM tersisa).
// • Tidak bisa di-grouping (iDRG 36…, INA-CBG X…) → kotak rose + saran perbaikan dari pra-cek.
// • Opsi stage 1 belum diputuskan → kotak amber + tombol pilih (final ditolak sampai diputuskan).
// • Final hanya bila: koding tersimpan, hasil valid, opsi diputuskan, data klaim tidak basi — alasan yang
//   menghalangi ditulis di bawah tombol (aria-describedby), bukan tombol mati tanpa alasan.
// • Riwayat grouping (append-only, C-S04) di Collapsible.
// • `catatanKunci` (grouping belum tersedia di sumber server / tanpa izin grouping) → catatan slate bergembok
//   di bawah kepala kartu, dan arahan kosong tidak menyuruh menjalankan grouping.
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
import { NAMA_SISTEM, TAHAP_KODING, TAHAP_REEDIT, hasilSistem, imTersisa, opsiMenunggu, runSistem, runTerakhir, stage1Terakhir, type SistemKoding } from "./kodingDraft";

export type ProsesGrouping = "grouping" | "final" | "reedit" | null;

const INFO: Record<SistemKoding, { labelKode: string; opsi: string; awalanGagal: string; ikon: string }> = {
  idrg: { labelKode: "Kode iDRG", opsi: "top-up", awalanGagal: "36…", ikon: "bg-teal-100 text-teal-700" },
  inacbg: { labelKode: "Kode CBG", opsi: "special CMG", awalanGagal: "X…", ikon: "bg-sky-100 text-sky-700" },
};

function Selisih({ tarif, tarifRs }: { tarif: number; tarifRs: number }) {
  const selisih = tarif - tarifRs;
  const persen = tarifRs > 0 ? Math.round((Math.abs(selisih) / tarifRs) * 100) : 0;
  return (
    <span className={cn("text-[11px] font-medium tabular-nums", selisih >= 0 ? "text-emerald-800" : "text-rose-800")}>
      {selisih >= 0 ? "Surplus" : "Defisit"} {rp(Math.abs(selisih))}
      <span className="font-normal text-muted-foreground"> ({persen}% dari tarif RS)</span>
    </span>
  );
}

export default function HasilGrouping({
  sistem,
  klaim,
  dirty,
  temuan,
  izinUbah,
  catatanKunci = null,
  proses,
  sorot,
  onGrouping,
  onOpsi,
  onFinal,
  onReedit,
}: {
  sistem: SistemKoding;
  klaim: KlaimDetailDTO;
  dirty: boolean;
  temuan: TemuanPraCek[];
  izinUbah: boolean;
  /** Mengapa grouping/final/re-edit tidak bisa dijalankan di sini (ditampilkan bila `izinUbah` false). */
  catatanKunci?: string | null;
  proses: ProsesGrouping | "simpan" | "simpan_grouping" | "kirim_ulang";
  /** Sorot sebentar sesudah grouping / final. */
  sorot: "grouping" | "final" | null;
  onGrouping: () => void;
  onOpsi: () => void;
  onFinal: () => void;
  onReedit: () => void;
}) {
  const id = useId();
  const info = INFO[sistem];
  const nama = NAMA_SISTEM[sistem];
  const hasil = hasilSistem(klaim, sistem);
  const run = hasil ? runTerakhir(klaim, sistem) : null;
  const s1 = hasil ? stage1Terakhir(klaim, sistem) : null;
  const runs = runSistem(klaim, sistem);
  const menunggu = opsiMenunggu(klaim, sistem);
  const tahapKoding = TAHAP_KODING[sistem].includes(klaim.tahap);
  const bisaReedit = izinUbah && TAHAP_REEDIT[sistem].includes(klaim.tahap);
  const adaDxTersimpan = klaim.koding.some((i) => i.sistem === sistem && i.jenis === "dx");
  const sisaIm = sistem === "inacbg" ? imTersisa(klaim) : 0;
  const sibuk = proses !== null;
  const bisaGrouping = izinUbah && tahapKoding && !dirty && adaDxTersimpan && sisaIm === 0;

  const dipilih = run?.stage === 2 && s1 ? s1.opsi.filter((o) => run.pilihan.includes(o.kode)) : [];
  const tarifDasar = s1?.tarif ?? hasil?.tarif ?? 0;

  const penghalang: string[] = [];
  if (hasil && tahapKoding) {
    if (dirty) penghalang.push("Simpan perubahan koding lalu grouping ulang.");
    if (!hasil.valid) penghalang.push("Hasil tidak bisa di-grouping — perbaiki koding lalu grouping ulang.");
    if (menunggu) penghalang.push(`Putuskan opsi ${info.opsi} dulu (pilih atau tolak semua).`);
    if (klaim.basi.ya) penghalang.push("Data EHIS berubah — kirim ulang data klaim dulu.");
  }
  const bisaFinal = izinUbah && tahapKoding && hasil !== null && penghalang.length === 0;
  const saranUngroupable = hasil && !hasil.valid ? (temuan[0]?.saran ?? KELAS_GALAT_INFO.grouping.saran) : null;

  const tampilKunci = !izinUbah && catatanKunci !== null && (tahapKoding || TAHAP_REEDIT[sistem].includes(klaim.tahap));

  const arahanKosong = tampilKunci
    ? dirty
      ? "Koding berubah — simpan dulu lewat bilah bawah kartu koding."
      : adaDxTersimpan
        ? `Koding tersimpan di E-Klaim, siap di-grouping begitu grouping ${nama} tersedia.`
        : "Tambahkan minimal satu diagnosa (diagnosa pertama = utama), lalu simpan."
    : sisaIm > 0
      ? `Ganti ${angka(sisaIm)} kode IM yang tidak berlaku di INA-CBG, simpan, lalu jalankan grouping.`
      : !adaDxTersimpan && !dirty
        ? "Tambahkan minimal satu diagnosa (diagnosa pertama = utama), simpan, lalu jalankan grouping."
        : dirty
          ? "Koding berubah — pakai Simpan & grouping di bilah bawah kartu koding."
          : sistem === "idrg"
            ? "Koding tersimpan. Jalankan grouping untuk mendapat kode DRG dan tarif iDRG."
            : "Koding tersimpan. Jalankan grouping untuk mendapat kode CBG dan tarif INA-CBG.";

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
          <span aria-hidden="true" className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", info.ikon)}>
            <Layers className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 basis-48">
            <h2 id={id} className="text-sm font-semibold">
              Grouping {nama}
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {run ? (
                <>
                  {run.logicVersion} · stage {run.stage} · <time dateTime={run.at}>{waktu(run.at)}</time> · {run.oleh}
                </>
              ) : (
                "Belum di-grouping"
              )}
            </p>
          </div>
          {hasil &&
            (hasil.final ? (
              <BadgeNada tone="emerald" titik>
                Final {nama}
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

        {tampilKunci && (
          <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-700 ring-1 ring-slate-200/70">
            <Lock aria-hidden="true" className="mt-px size-3.5 shrink-0 text-slate-500" />
            {catatanKunci}
          </p>
        )}

        {!hasil ? (
          <div className="flex flex-col items-start gap-2.5 rounded-xl border border-dashed border-slate-200 px-4 py-4 sm:flex-row sm:items-center">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Sparkles className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium">Belum ada hasil grouping {nama}</p>
              <p className="text-[11px] text-muted-foreground">{arahanKosong}</p>
            </div>
            {bisaGrouping && tombolGrouping("Jalankan grouping", "default")}
          </div>
        ) : (
          <>
            <div className={cn("@container transition-opacity", dirty && tahapKoding && "opacity-60")}>
              <div className="grid gap-2 @xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <div className={cn("flex min-w-0 flex-col gap-1 rounded-xl px-3.5 py-3", hasil.valid ? (sistem === "idrg" ? "bg-teal-50/70" : "bg-sky-50/70") : "bg-rose-50")}>
                  <span className="text-[11px] text-muted-foreground">{info.labelKode}</span>
                  <span className={cn("text-2xl leading-tight font-semibold tracking-tight tabular-nums", hasil.valid ? "text-slate-950" : "text-rose-900")}>
                    {hasil.kode}
                  </span>
                  <span className="text-xs text-foreground/80">{hasil.deskripsi}</span>
                  {run && (run.mdc || run.costWeight !== null) && (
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
                  <span className="text-[11px] text-muted-foreground">
                    Tarif {nama}
                    {sistem === "inacbg" && (klaim.jenisRawat === "RI" ? ` · kelas ${klaim.kelasHak}` : " · rawat jalan")}
                  </span>
                  <span className="text-lg leading-tight font-semibold tabular-nums">{hasil.valid ? rp(hasil.tarif) : "—"}</span>
                  {hasil.valid && dipilih.length > 0 && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {rp(tarifDasar)} + {info.opsi} {rp(dipilih.reduce((a, o) => a + o.tarif, 0))}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground tabular-nums">Tarif RS {rp(klaim.tarifRsBruto)}</span>
                  {hasil.valid && sistem === "inacbg" && <Selisih tarif={hasil.tarif} tarifRs={klaim.tarifRsBruto} />}
                  {sistem === "inacbg" && klaim.idrg?.valid && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      iDRG {klaim.idrg.kode} · {rp(klaim.idrg.tarif)}
                    </span>
                  )}
                  <span className="mt-auto pt-1 text-[10px] text-muted-foreground">
                    {sistem === "idrg" ? "Informasi uji coba — yang dibayar masih tarif INA-CBG" : "Dasar pembayaran klaim JKN masa transisi"}
                  </span>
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
                  <p className="text-xs font-semibold">
                    Final {nama} ditolak untuk hasil {info.awalanGagal}
                  </p>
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
                      <p className="text-xs font-semibold">
                        {angka(s1.opsi.length)} opsi {info.opsi} menunggu keputusan
                      </p>
                      <p>Pilih yang sesuai layanan, atau tolak semua. Final {nama} menunggu keputusan ini.</p>
                    </>
                  ) : dipilih.length > 0 ? (
                    <p>
                      <span className="font-semibold">{sistem === "idrg" ? "Top-up" : "Special CMG"} dipilih:</span>{" "}
                      {dipilih.map((o) => `${o.kode} ${o.deskripsi.toLowerCase()} (+${rp(o.tarif)})`).join(" · ")}
                    </p>
                  ) : (
                    <p>
                      <span className="font-semibold">Semua opsi {info.opsi} ditolak</span> ({angka(s1.opsi.length)} opsi).
                    </p>
                  )}
                </div>
                {izinUbah && tahapKoding && !dirty && (
                  <Button
                    type="button"
                    size="xs"
                    variant={menunggu ? "default" : "ghost"}
                    onClick={() => !sibuk && onOpsi()}
                    aria-disabled={sibuk || undefined}
                    className={cn("aria-disabled:opacity-70", menunggu ? "bg-amber-600 text-white hover:bg-amber-700" : "text-teal-800")}
                  >
                    {menunggu ? `Pilih ${info.opsi}` : "Ubah pilihan"}
                  </Button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              {runs.length > 0 && (
                <Collapsible className="order-last w-full">
                  <CollapsibleTrigger className="group/rw flex items-center gap-1.5 rounded text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600">
                    <ChevronDown aria-hidden="true" className="size-3 transition-transform group-data-[state=open]/rw:rotate-180" />
                    Riwayat grouping <span className="tabular-nums">({angka(runs.length)})</span>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <ol className="mt-2 flex flex-col gap-1">
                      {[...runs].reverse().map((r) => (
                        <li key={r.id} className="flex flex-wrap items-baseline gap-x-2 rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px] tabular-nums">
                          <span className="font-medium">Stage {r.stage}</span>
                          <span className={cn("font-semibold", !r.valid && "text-rose-800")}>{r.kode}</span>
                          <span>{r.valid ? rp(r.tarif) : "ungroupable"}</span>
                          {r.stage === 2 && (
                            <span className="text-muted-foreground">{r.pilihan.length ? `${info.opsi} ${r.pilihan.join(", ")}` : `tolak semua ${info.opsi}`}</span>
                          )}
                          <span className="ml-auto text-muted-foreground">
                            {r.oleh} · <time dateTime={r.at}>{waktu(r.at)}</time>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </CollapsibleContent>
                </Collapsible>
              )}

              {izinUbah && tahapKoding && !dirty && sisaIm === 0 && tombolGrouping("Grouping ulang", "outline")}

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
                    Final {nama}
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
                    Re-edit {nama}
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
                  {sistem === "idrg"
                    ? "iDRG terkunci. Langkah berikutnya: import koding ke INA-CBG (tab Koding INA-CBG) — tarif yang dibayar ditentukan di sana."
                    : "INA-CBG terkunci. Langkah berikutnya: final klaim oleh verifikator (kartu Final klaim di atas), lalu kirim ke pusat data Kemenkes & BPJS."}
                </p>
              )}
            </div>
          </>
        )}
      </section>
    </Card>
  );
}
