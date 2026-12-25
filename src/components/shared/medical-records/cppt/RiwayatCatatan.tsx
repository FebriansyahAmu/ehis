"use client";

import { useCallback, useMemo } from "react";
import { BadgeCheck } from "lucide-react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getRiwayatCppt } from "@/lib/api/cppt/cppt";
import type { CPPTEntry } from "@/lib/data";
import { fmtDate } from "../cpptShared";
import { susunPerubahan, type BagianBerubah, type PerubahanCatatan } from "./riwayatCppt";

function Isi({ judul, teks }: { judul: string; teks: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-slate-500">{judul}</dt>
      <dd className="text-xs/relaxed whitespace-pre-line text-slate-800 wrap-anywhere">
        {teks || <span className="text-slate-500">Kosong</span>}
      </dd>
    </div>
  );
}

function Bagian({ label, sebelum, sesudah }: BagianBerubah) {
  return (
    <section className="flex flex-col gap-1.5 rounded-lg bg-slate-50 px-3 py-2">
      <h4 className="text-xs font-medium text-slate-900">{label}</h4>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
        <Isi judul="Sebelum" teks={sebelum} />
        <Isi judul="Sesudah" teks={sesudah} />
      </dl>
    </section>
  );
}

function Perubahan({ diubahPada, diubahOleh, verifiedBy, verifiedAt, bagian }: PerubahanCatatan) {
  return (
    <li className="flex flex-col gap-2">
      <h3 className="text-xs text-slate-600">
        <span className="font-medium text-slate-900 tabular-nums">{diubahPada}</span> oleh {diubahOleh}
      </h3>
      {verifiedBy && (
        <p className="flex items-start gap-1.5 text-xs/relaxed text-amber-900">
          <BadgeCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Isi sebelumnya sudah diverifikasi {verifiedBy}
          {verifiedAt && ` pada ${verifiedAt}`}. Verifikasi itu gugur karena isinya diubah.
        </p>
      )}
      {bagian.map((b) => (
        <Bagian key={b.label} {...b} />
      ))}
    </li>
  );
}

interface Props {
  kunjunganId: string;
  entri: CPPTEntry;
  onTutup: () => void;
}

export function RiwayatCatatan({ kunjunganId, entri, onTutup }: Props) {
  const ambil = useCallback((signal: AbortSignal) => getRiwayatCppt(kunjunganId, entri.id, signal), [kunjunganId, entri.id]);
  const { data, galat, muat } = useMuat(ambil);
  const perubahan = useMemo(
    () => data && susunPerubahan(data, { ...entri, jenisCatatan: entri.jenisCatatan ?? "SOAP" }),
    [data, entri],
  );

  return (
    <Dialog open onOpenChange={(buka) => !buka && onTutup()}>
      <DialogContent data-accent="sky" className="flex max-h-[85dvh] flex-col gap-3 p-5 sm:max-w-2xl">
        <DialogHeader className="gap-1 pr-6">
          <DialogTitle className="text-sm">Riwayat perubahan catatan</DialogTitle>
          <DialogDescription className="text-xs/relaxed">
            Catatan {entri.penulis}, {entri.tanggal ? `${fmtDate(entri.tanggal)} ` : ""}{entri.waktu}. Perubahan terbaru di atas.
          </DialogDescription>
        </DialogHeader>
        <div className="relative -mx-5 min-h-0 overflow-y-auto px-5">
          {galat && !perubahan && <GalatSederhana judul="Riwayat tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
          {!galat && !perubahan && (
            <div className="flex flex-col gap-2" aria-busy="true" aria-label="Memuat riwayat perubahan">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-20 rounded-lg" />
            </div>
          )}
          {perubahan && (
            <ol className="flex flex-col gap-5">
              {perubahan.map((p) => (
                <Perubahan key={p.versi} {...p} />
              ))}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
