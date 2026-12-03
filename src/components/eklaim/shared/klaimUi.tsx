"use client";

// Potongan UI bersama E-Klaim (alur WS 5.10): badge tahap / status BPJS / jenis rawat, tenggat pengajuan,
// rangkaian episode IGD → rawat inap, dan daftar syarat kesiapan (gerbang EKL-FR-F1/F2/F3).
// Kartu, badge bernada, grup tombol saring, dan alert galat dipakai ulang dari UI bersama V-Claim &
// GalatMuat — satu bahasa visual dengan modul BPJS/Billing/Inventory.
// Komponen shadcn: Badge · Popover · Button.

import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, CircleMinus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { cn } from "@/lib/ui/utils";
import type {
  EpisodeKunjunganDTO,
  JenisRawat,
  KesiapanDTO,
  KlaimTahap,
  StatusBpjs,
  SyaratDTO,
  TenggatDTO,
} from "@/lib/schemas/eklaim/klaim";
import {
  JUMLAH_LANGKAH,
  STATUS_BPJS_INFO,
  SYARAT_LABEL,
  TAHAP_INFO,
  labelBulan,
  langkahSelesai,
  labelSisa,
  nadaTenggat,
  sisaTenggat,
  tglKalender,
} from "./klaimLabel";

export { BadgeNada, KARTU, KolomSaring, Meter, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
export { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";

export function TahapBadge({ tahap, className }: { tahap: KlaimTahap; className?: string }) {
  const t = TAHAP_INFO[tahap];
  return (
    <BadgeNada tone={t.tone} titik className={className}>
      {t.label}
    </BadgeNada>
  );
}

/**
 * Tujuh ruas kecil kemajuan alur (dekoratif — teks tahap ada di TahapBadge di sebelahnya).
 * Selesai = teal, langkah berjalan = teal muda (rose bila bermasalah), sisanya abu.
 */
export function ProgresTahap({ tahap, masalah = false, className }: { tahap: KlaimTahap; masalah?: boolean; className?: string }) {
  const n = langkahSelesai(tahap);
  const selesaiSemua = n >= JUMLAH_LANGKAH;
  return (
    <span aria-hidden="true" className={cn("flex items-center gap-0.5", className)}>
      {Array.from({ length: JUMLAH_LANGKAH }, (_, j) => (
        <span
          key={j}
          className={cn(
            "h-1 w-2.5 rounded-full",
            j < n ? (selesaiSemua ? "bg-emerald-500" : "bg-teal-500") : j === n ? (masalah ? "bg-rose-400" : "bg-teal-200") : "bg-slate-200",
          )}
        />
      ))}
    </span>
  );
}

export function StatusBpjsBadge({ status, className }: { status: StatusBpjs | null; className?: string }) {
  if (!status) return <span className={cn("text-[11px] text-muted-foreground", className)}>Belum dikirim</span>;
  const s = STATUS_BPJS_INFO[status];
  return (
    <BadgeNada tone={s.tone} className={className}>
      {s.label}
    </BadgeNada>
  );
}

export function JenisRawatBadge({ jenis }: { jenis: JenisRawat }) {
  return <BadgeNada tone={jenis === "RI" ? "cyan" : "sky"}>{jenis === "RI" ? "Rawat inap" : "Rawat jalan"}</BadgeNada>;
}

const LABEL_UNIT: Record<EpisodeKunjunganDTO["unit"], string> = { IGD: "IGD", RawatJalan: "Rawat jalan", RawatInap: "Rawat inap" };

/** "IGD → Rawat inap" bila episode lebih dari satu kunjungan (C-D08). */
export function EpisodeRangkai({ episode, className }: { episode: EpisodeKunjunganDTO[]; className?: string }) {
  if (episode.length < 2) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px] text-muted-foreground", className)}>
      <span className="sr-only">Episode gabungan: </span>
      {episode.map((e, i) => (
        <span key={e.kunjunganId} className="inline-flex items-center gap-1">
          {i > 0 && <ArrowRight aria-hidden="true" className="size-3" />}
          {LABEL_UNIT[e.unit]}
        </span>
      ))}
    </span>
  );
}

/** Batas pengajuan bulan layanan + sisa hari (amber ≤ 7 hari, rose lewat). */
export function Tenggat({ tenggat, ringkas = false }: { tenggat: TenggatDTO; ringkas?: boolean }) {
  const sisa = sisaTenggat(tenggat);
  return (
    <span className="flex flex-col gap-0.5">
      <BadgeNada tone={nadaTenggat(sisa)} className="w-fit tabular-nums">
        {labelSisa(sisa)}
      </BadgeNada>
      {!ringkas && (
        <span className="text-[11px] text-muted-foreground tabular-nums">
          Batas {tglKalender(tenggat.batasAjuan)} · layanan {labelBulan(tenggat.bulanLayanan)}
        </span>
      )}
    </span>
  );
}

// ── Syarat kesiapan ─────────────────────────────────────────

const IKON_SYARAT = {
  lolos: { Ikon: CheckCircle2, kelas: "text-emerald-600", sr: "Terpenuhi" },
  kurang: { Ikon: XCircle, kelas: "text-rose-600", sr: "Belum terpenuhi" },
  peringatan: { Ikon: AlertTriangle, kelas: "text-amber-600", sr: "Peringatan" },
  tidak_berlaku: { Ikon: CircleMinus, kelas: "text-slate-400", sr: "Tidak berlaku" },
} as const;

export function DaftarSyarat({ syarat, className }: { syarat: SyaratDTO[]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-2", className)}>
      {syarat.map((s) => {
        const ik = IKON_SYARAT[s.status];
        return (
          <li key={s.kode} className="flex items-start gap-2">
            <ik.Ikon aria-hidden="true" className={cn("mt-0.5 size-3.5 shrink-0", ik.kelas)} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-xs font-medium">
                <span className="sr-only">{ik.sr}: </span>
                {SYARAT_LABEL[s.kode]}
                {s.status !== "lolos" && s.status !== "tidak_berlaku" && (
                  <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                    · menghalangi {s.menghalangi === "buat_klaim" ? "buat klaim" : "final klaim"}
                  </span>
                )}
              </span>
              <span className="text-[11px] text-muted-foreground">{s.keterangan}</span>
            </span>
            {s.tautan && s.status !== "lolos" && (
              <Button asChild variant="ghost" size="xs" className="shrink-0 text-teal-800">
                <Link href={s.tautan}>
                  Perbaiki<span className="sr-only"> {SYARAT_LABEL[s.kode]}</span>
                </Link>
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Ringkasan kesiapan untuk sel tabel — klik membuka daftar syarat lengkap. */
export function KesiapanRingkas({ kesiapan, nama }: { kesiapan: KesiapanDTO; nama: string }) {
  const kurangBuat = kesiapan.syarat.filter((s) => s.menghalangi === "buat_klaim" && s.status === "kurang").length;
  const kurangFinal = kesiapan.syarat.filter((s) => s.menghalangi === "final_klaim" && s.status === "kurang").length;
  const peringatan = kesiapan.syarat.filter((s) => s.status === "peringatan").length;

  const [tone, label] = kurangBuat
    ? (["rose", `${kurangBuat} syarat kurang`] as const)
    : kurangFinal
      ? (["amber", `Bisa dibuat · ${kurangFinal} syarat final`] as const)
      : (["emerald", "Siap dibuat"] as const);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="group/kes inline-flex flex-col items-start gap-0.5 rounded-md text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          <span className="inline-flex items-center gap-1">
            <BadgeNada tone={tone} titik>
              {label}
            </BadgeNada>
            <ChevronDown aria-hidden="true" className="size-3 text-muted-foreground group-hover/kes:text-foreground" />
          </span>
          {peringatan > 0 && (
            <span className="text-[11px] text-amber-800 tabular-nums">{peringatan} peringatan RME</span>
          )}
          <span className="sr-only">— lihat syarat klaim {nama}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent data-accent="teal" align="start" className="w-80 p-3">
        <p className="mb-2 text-xs font-semibold">Kesiapan klaim · {nama}</p>
        <DaftarSyarat syarat={kesiapan.syarat} />
        {kesiapan.gerbangSeb === "peringatan" && (
          <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-muted-foreground">
            Syarat RME (TTE, NIK Dukcapil, SATUSEHAT) masih berupa peringatan untuk bulan layanan ini dan baru memblokir
            mulai bulan layanan Juni 2027.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
