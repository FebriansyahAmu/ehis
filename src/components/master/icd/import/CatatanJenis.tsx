"use client";

// Catatan hasil deteksi jenis berkas (dari kolom SAB/VERSION atau kolom IM) di langkah Mapping &
// Preview. Tiga keadaan:
//   • berkas campuran (SAB berisi ICD9CM_2010_IM + ICD10_2010_IM) → catatan teal berisi jumlah
//     baris per jenis; tiap baris masuk ke katalognya sendiri (SAB kosong → bentuk kode);
//   • target = hasil deteksi & tadi diganti otomatis → catatan teal + "Kembalikan ke <asal>";
//   • target ≠ hasil deteksi → peringatan amber + "Ganti ke <deteksi>" (cegah katalog WHO
//     tercampur kode IM atau sebaliknya).
// Dua keadaan terakhir memakai satu tombol di posisi yang sama (fokus keyboard tidak hilang).
// role="note" — bukan live region; teksnya tampak, tidak perlu diumumkan.

import { ArrowLeftRight, Info, Split, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/ui/utils";
import type { IcdJenis } from "@/lib/master/icdMock";
import { JENIS_CFG } from "../icdShared";
import type { RincianJenis } from "./normalisasiKode";

export interface DeteksiJenis {
  jenis: IcdJenis;
  alasan: string;
  /** Jenis pilihan pengguna sebelum diganti otomatis (null = tidak diganti). */
  dari: IcdJenis | null;
  /** Berkas campuran: jumlah baris per jenis (≥ 2 entri). */
  rincian?: RincianJenis[];
  /** Baris berkas campuran tanpa SAB yang dikenali → dipisah menurut bentuk kode. */
  tanpaSab?: number;
}

const angka = (n: number) => n.toLocaleString("id-ID");

export default function CatatanJenis({
  deteksi, jenis, onJenisChange,
}: {
  deteksi: DeteksiJenis | null;
  jenis: IcdJenis;
  onJenisChange: (j: IcdJenis) => void;
}) {
  if (!deteksi) return null;
  if (deteksi.rincian && deteksi.rincian.length > 1) {
    return <CatatanCampuran rincian={deteksi.rincian} tanpaSab={deteksi.tanpaSab ?? 0} jenis={jenis} />;
  }

  const cocok = deteksi.jenis === jenis;
  if (cocok && !deteksi.dari) return null;

  const cfgDeteksi = JENIS_CFG[deteksi.jenis];
  const cfgTarget = JENIS_CFG[jenis];
  const tujuan: IcdJenis = cocok ? (deteksi.dari as IcdJenis) : deteksi.jenis;

  return (
    <div
      role="note"
      className={cn(
        "flex flex-col gap-2 rounded-lg px-3 py-2 ring-1 ring-inset sm:flex-row sm:items-center",
        cocok ? "bg-teal-50/70 ring-teal-200" : "bg-amber-50 ring-amber-200",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2">
        {cocok ? (
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-teal-700" />
        ) : (
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
        )}
        <p className={cn("text-[11px] leading-snug", cocok ? "text-teal-900" : "text-amber-900")}>
          {cocok ? (
            <>
              Target diganti otomatis ke <strong>{cfgDeteksi.label}</strong> — {deteksi.alasan}.
            </>
          ) : (
            <>
              Berkas tampaknya <strong>{cfgDeteksi.label}</strong> ({deteksi.alasan}), sedangkan target saat ini{" "}
              <strong>{cfgTarget.label}</strong>. Impor ke jenis yang salah akan mencampur katalog.
            </>
          )}
        </p>
      </div>
      <Button
        type="button"
        size="xs"
        variant="outline"
        onClick={() => onJenisChange(tujuan)}
        className={cn(
          "self-start bg-white sm:self-auto",
          cocok
            ? "border-teal-200 text-teal-800 hover:bg-teal-50 hover:text-teal-900"
            : "border-amber-300 text-amber-900 hover:bg-amber-100 hover:text-amber-950",
        )}
      >
        <ArrowLeftRight aria-hidden="true" />
        {cocok ? `Kembalikan ke ${JENIS_CFG[tujuan].short}` : `Ganti ke ${JENIS_CFG[tujuan].short}`}
      </Button>
    </div>
  );
}

// ── Berkas campuran ──────────────────────────────────────

function CatatanCampuran({
  rincian, tanpaSab, jenis,
}: {
  rincian: RincianJenis[];
  tanpaSab: number;
  jenis: IcdJenis;
}) {
  const im = JENIS_CFG[jenis].kelompok === "IM";
  return (
    <div role="note" className="flex flex-col gap-2 rounded-lg bg-teal-50/70 px-3 py-2.5 ring-1 ring-teal-200 ring-inset">
      <div className="flex items-start gap-2">
        <Split aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 rotate-90 text-teal-700" />
        <div className="min-w-0 text-[11px] leading-snug text-teal-950">
          <p className="font-semibold">Berkas berisi {rincian.length} jenis kode — dipisah otomatis</p>
          <p className="mt-0.5 text-teal-900/80">
            Tiap baris masuk ke katalognya sendiri sesuai kolom SAB, jadi ICD-9 IM dan ICD-10 IM tidak tercampur.
            {tanpaSab > 0 && (
              <>
                {" "}
                <span className="tabular-nums">{angka(tanpaSab)}</span> baris tanpa SAB yang dikenali dipisah menurut
                pola kodenya: huruf lalu angka (A09) → <strong>{JENIS_CFG[im ? "ICD-10-IM" : "ICD-10"].short}</strong>,
                selainnya → <strong>{JENIS_CFG[im ? "ICD-9-IM" : "ICD-9"].short}</strong>.
              </>
            )}
          </p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-1.5 pl-5.5" aria-label="Jumlah baris per jenis">
        {rincian.map((r) => {
          const cfg = JENIS_CFG[r.jenis];
          const Ikon = cfg.icon;
          return (
            <li key={r.jenis}>
              <Badge
                variant="outline"
                className={cn("gap-1 border-transparent bg-white font-semibold ring-1 ring-inset", cfg.text, cfg.ring)}
              >
                <Ikon aria-hidden="true" />
                {cfg.short}
                <span className="font-normal text-slate-600 tabular-nums">· {angka(r.n)} baris</span>
              </Badge>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
