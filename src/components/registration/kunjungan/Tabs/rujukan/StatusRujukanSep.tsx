"use client";

// Status Rujukan ⇄ SEP kunjungan ini (gerbang B): rujukan tertaut · SEP (diagnosa awal) · diagnosa
// klinis terkini. Aturan BPJS: diagnosa awal SEP = diagnosa rujukan → beda = sorot amber + tombol
// "Samakan diagnosa SEP" (konfirmasi di dialog). Diagnosa klinis beda dari rujukan = catatan lunak
// (sky) saja. SEP belum terbit → arahkan ke tab Ubah Penjamin. Komponen shadcn: Card · Badge ·
// Button · Skeleton · Alert (GalatSederhana).

import type { ReactNode } from "react";
import { ArrowRight, Check, FileText, Info, RefreshCw, ShieldCheck, Stethoscope, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { cn } from "@/lib/ui/utils";
import type { RujukanLinkState } from "./useRujukanLink";
import { fmtDate } from "./rujukanTypes";

export const SUMBER_LABEL: Record<string, string> = {
  RujukanMasuk: "Rujukan masuk",
  KontrolPascaRanap: "Kontrol pasca ranap",
  RujukanIGD: "Rujukan IGD",
};

function Sel({
  ikon: Ikon,
  label,
  nilai,
  kosong,
  children,
  sorot,
}: {
  ikon: LucideIcon;
  label: string;
  nilai: string | null;
  kosong: string;
  children?: ReactNode;
  sorot?: "amber" | "emerald";
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-0.5 rounded-xl px-3 py-2.5",
        sorot === "amber" ? "bg-amber-50 ring-1 ring-amber-200" : "bg-slate-50",
      )}
    >
      <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Ikon aria-hidden="true" className="size-3.5" />
        {label}
      </dt>
      <dd className={cn("truncate text-xs font-semibold tracking-wide tabular-nums", !nilai && "font-normal tracking-normal text-muted-foreground")}>
        {nilai ?? kosong}
      </dd>
      {children && <dd className="min-w-0 text-[11px] text-muted-foreground">{children}</dd>}
    </div>
  );
}

export function StatusRujukanSep({
  state,
  onSamakan,
  onBukaPenjamin,
  bolehUbah,
}: {
  state: RujukanLinkState;
  /** Buka konfirmasi "samakan diagnosa SEP dengan rujukan". */
  onSamakan: () => void;
  onBukaPenjamin?: () => void;
  bolehUbah: boolean;
}) {
  const { loading, rujukan, sep, primaryDx, galatMuat, refetch } = state;

  if (loading) {
    return (
      <Card className={cn(KARTU, "gap-3 p-4")} aria-busy="true" aria-label="Memuat status rujukan dan SEP">
        <Skeleton className="h-5 w-52 rounded" />
        <div className="grid gap-2 sm:grid-cols-3">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      </Card>
    );
  }

  const dxRujukan = rujukan?.diagnosaKode ?? null;
  const dxSep = sep?.diagAwal ?? null;
  const beda = !!sep && !!rujukan && (dxSep ?? "") !== (dxRujukan ?? "");
  const klinisBeda = !!primaryDx.kode && !!dxRujukan && primaryDx.kode !== dxRujukan;

  const status: { tone: BadgeTone; label: string } = !rujukan
    ? { tone: "slate", label: "Belum ada rujukan" }
    : !sep
      ? { tone: "sky", label: "Menunggu SEP" }
      : beda
        ? { tone: "amber", label: "Diagnosa SEP berbeda" }
        : { tone: "emerald", label: "Selaras" };

  return (
    <Card className={cn(KARTU, "gap-3 p-4")}>
      <section aria-labelledby="status-rujukan-judul" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
          <div className="min-w-0">
            <h3 id="status-rujukan-judul" className="text-sm font-semibold">
              Rujukan &amp; SEP kunjungan ini
            </h3>
            <p className="text-[11px] text-muted-foreground">Diagnosa awal SEP harus sama dengan diagnosa pada rujukan</p>
          </div>
          <BadgeNada tone={status.tone} titik>
            {status.label}
          </BadgeNada>
        </div>

        <dl className="grid gap-2 sm:grid-cols-3">
          <Sel ikon={FileText} label="Rujukan tertaut" nilai={rujukan?.noRujukan ?? null} kosong="Belum ada">
            {rujukan ? (
              <>
                {SUMBER_LABEL[rujukan.sumber] ?? rujukan.sumber}
                {rujukan.tglRujukan ? <span className="tabular-nums"> · {fmtDate(rujukan.tglRujukan)}</span> : null}
                {dxRujukan && (
                  <span className="mt-0.5 block truncate text-slate-700">
                    <span className="font-semibold tabular-nums">{dxRujukan}</span> · {rujukan.diagnosaNama ?? "—"}
                  </span>
                )}
              </>
            ) : (
              "Pilih rujukan di bawah"
            )}
          </Sel>

          <Sel ikon={ShieldCheck} label="SEP" nilai={sep ? (sep.noSep ?? "Draf (belum terbit)") : null} kosong="Belum terbit" sorot={beda ? "amber" : undefined}>
            {sep ? (
              <span className={cn("flex items-center gap-1", beda ? "text-amber-900" : "text-slate-700")}>
                {beda ? (
                  <TriangleAlert aria-hidden="true" className="size-3 shrink-0 text-amber-700" />
                ) : dxSep && rujukan ? (
                  <Check aria-hidden="true" className="size-3 shrink-0 text-emerald-600" />
                ) : null}
                Diagnosa awal <span className="font-semibold tabular-nums">{dxSep ?? "kosong"}</span>
              </span>
            ) : onBukaPenjamin ? (
              <Button type="button" variant="link" size="xs" onClick={onBukaPenjamin} className="h-auto p-0 text-[11px] text-emerald-800">
                Terbitkan di Ubah Penjamin
                <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              "Terbitkan di tab Ubah Penjamin"
            )}
          </Sel>

          <Sel ikon={Stethoscope} label="Diagnosa klinis" nilai={primaryDx.kode} kosong="Belum dikoding">
            {primaryDx.kode ? <span className="block truncate text-slate-700">{primaryDx.nama ?? "—"}</span> : "Diagnosa utama rekam medis"}
          </Sel>
        </dl>

        {beda && (
          <div role="note" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
            <TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-amber-700" />
            <p className="min-w-0 flex-1 basis-56">
              <span className="font-semibold">SEP tidak sesuai rujukan.</span> Diagnosa awal SEP{" "}
              <span className="font-semibold tabular-nums">{dxSep ?? "kosong"}</span>, sedangkan rujukan{" "}
              <span className="font-semibold tabular-nums">{dxRujukan ?? "kosong"}</span>. Klaim bisa ditolak verifikator.
            </p>
            {bolehUbah && (
              <Button type="button" size="xs" onClick={onSamakan} className="bg-amber-600 text-white hover:bg-amber-700">
                <RefreshCw aria-hidden="true" />
                Samakan diagnosa SEP
              </Button>
            )}
          </div>
        )}

        {!beda && klinisBeda && (
          <p role="note" className="flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2 text-[11.5px]/relaxed text-sky-950">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-sky-700" />
            <span>
              Diagnosa klinis terkini (<span className="font-semibold tabular-nums">{primaryDx.kode}</span>) berbeda dari diagnosa rujukan (
              <span className="font-semibold tabular-nums">{dxRujukan}</span>). Bila perlu, pilih atau buat rujukan baru agar SEP mengikuti.
            </span>
          </p>
        )}

        {galatMuat && <GalatSederhana judul="Status rujukan gagal dimuat" pesan={galatMuat} onUlang={refetch} />}
      </section>
    </Card>
  );
}
