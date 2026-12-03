"use client";

// Ringkasan alur klaim JKN di atas worklist (PRD §8.1–8.2): Belum diklaim → iDRG → INA-CBG → Siap kirim →
// Terkirim, ditambah "Perlu tindakan" di ujung. Tiap ubin = tombol pintasan saringan (aria-pressed):
// memilihnya membuka tab & kelompok tahap yang sesuai — bukan sekadar angka.
// • Urutan langkah = <ol> (urutan bermakna); panah penghubung dekoratif (aria-hidden).
// • Warna mengikuti peta nada E-Klaim (slate · sky iDRG · teal INA-CBG · emerald selesai · amber
//   perhatian) dan selalu disertai label teks. Ubin aktif = cincin teal 2 px (tetap terlihat di
//   forced-colors lewat outline transparan).
// • Wadah sempit (container query) → 2 kolom; lebar → satu baris 6 ubin.

import { ArrowRight } from "lucide-react";
import type { KandidatDTO, KlaimListItemDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import {
  STATUS_BPJS_INFO,
  angka,
  kelompokDari,
  perluTindakan,
  rpRingkas,
  type KelompokTahap,
  type SaringKelompok,
} from "../shared/klaimLabel";

export type PilihanAlur = { tab: "kandidat" } | { tab: "klaim"; kelompok: SaringKelompok };

type Nada = "slate" | "sky" | "teal" | "emerald" | "amber";

const TITIK: Record<Nada, string> = {
  slate: "bg-slate-400",
  sky: "bg-sky-500",
  teal: "bg-teal-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
};

interface Ubin {
  kunci: string;
  label: string;
  nada: Nada;
  jumlah: number | null;
  ket: string;
  pilihan: PilihanAlur;
  aktif: boolean;
}

function UbinAlur({ u, onPilih, sorot }: { u: Ubin; onPilih: (p: PilihanAlur) => void; sorot?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={u.aktif}
      onClick={() => onPilih(u.pilihan)}
      className={cn(
        "group/ubin relative flex h-full w-full min-w-0 flex-col gap-1 rounded-xl bg-white px-3 py-2.5 text-left outline outline-transparent",
        "ring-1 ring-slate-200/80 transition-[box-shadow,background-color] hover:bg-slate-50 hover:ring-slate-300",
        "focus-visible:ring-2 focus-visible:ring-teal-600",
        "aria-pressed:bg-teal-50/50 aria-pressed:ring-2 aria-pressed:ring-teal-600",
        sorot && "bg-amber-50/60 ring-amber-200 hover:bg-amber-50 aria-pressed:bg-amber-50 aria-pressed:ring-amber-500",
      )}
    >
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground group-aria-pressed/ubin:text-foreground">
        <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", TITIK[u.nada])} />
        {u.label}
      </span>
      <span className={cn("text-lg leading-tight font-semibold tabular-nums", sorot && u.jumlah ? "text-amber-900" : "text-foreground")}>
        {u.jumlah === null ? <span className="text-muted-foreground">—</span> : angka(u.jumlah)}
      </span>
      <span className="truncate text-[11px] text-muted-foreground tabular-nums">{u.ket}</span>
    </button>
  );
}

export default function RingkasanAlur({
  kandidat,
  klaim,
  tab,
  kelompok,
  onPilih,
}: {
  kandidat: readonly KandidatDTO[] | null;
  klaim: readonly KlaimListItemDTO[] | null;
  tab: "kandidat" | "klaim";
  kelompok: SaringKelompok;
  onPilih: (p: PilihanAlur) => void;
}) {
  const per = (g: KelompokTahap) => klaim?.filter((k) => kelompokDari(k.tahap) === g) ?? null;
  const idrg = per("idrg");
  const inacbg = per("inacbg");
  const final = per("final");
  const terkirim = per("terkirim");
  const tindakan = klaim?.filter(perluTindakan) ?? null;

  const siapDibuat = kandidat?.filter((k) => k.kesiapan.bisaDibuat).length ?? 0;
  const nilaiSiapKirim = final?.reduce((s, k) => s + (k.inacbg?.valid ? k.inacbg.tarif : 0), 0) ?? 0;
  const pending = terkirim?.filter((k) => k.statusBpjs === "Pending").length ?? 0;
  const layak = terkirim?.filter((k) => k.statusBpjs === "Layak" || k.statusBpjs === "Dibayar").length ?? 0;

  const aktifKlaim = (g: SaringKelompok) => tab === "klaim" && kelompok === g;

  const langkah: Ubin[] = [
    {
      kunci: "kandidat",
      label: "Belum diklaim",
      nada: "slate",
      jumlah: kandidat?.length ?? null,
      ket: kandidat ? `${angka(siapDibuat)} siap dibuat` : "Memuat…",
      pilihan: { tab: "kandidat" },
      aktif: tab === "kandidat",
    },
    {
      kunci: "idrg",
      label: "iDRG",
      nada: "sky",
      jumlah: idrg?.length ?? null,
      ket: "Koding & grouping",
      pilihan: { tab: "klaim", kelompok: "idrg" },
      aktif: aktifKlaim("idrg"),
    },
    {
      kunci: "inacbg",
      label: "INA-CBG",
      nada: "teal",
      jumlah: inacbg?.length ?? null,
      ket: "Import, grouping, final",
      pilihan: { tab: "klaim", kelompok: "inacbg" },
      aktif: aktifKlaim("inacbg"),
    },
    {
      kunci: "final",
      label: "Siap kirim",
      nada: "emerald",
      jumlah: final?.length ?? null,
      ket: final && final.length > 0 ? `${rpRingkas(nilaiSiapKirim)} INA-CBG` : "Belum ada",
      pilihan: { tab: "klaim", kelompok: "final" },
      aktif: aktifKlaim("final"),
    },
    {
      kunci: "terkirim",
      label: "Terkirim",
      nada: "emerald",
      jumlah: terkirim?.length ?? null,
      ket: pending > 0 ? `${angka(pending)} ${STATUS_BPJS_INFO.Pending.label.toLowerCase()}` : `${angka(layak)} layak / dibayar`,
      pilihan: { tab: "klaim", kelompok: "terkirim" },
      aktif: aktifKlaim("terkirim"),
    },
  ];

  const ubinTindakan: Ubin = {
    kunci: "tindakan",
    label: "Perlu tindakan",
    nada: "amber",
    jumlah: tindakan?.length ?? null,
    ket: "Data berubah, galat, pending",
    pilihan: { tab: "klaim", kelompok: "tindakan" },
    aktif: aktifKlaim("tindakan"),
  };

  return (
    <nav aria-label="Ringkasan alur klaim" className="@container">
      <div className="grid gap-2 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,1fr)] @4xl:gap-3">
        <ol className="grid grid-cols-2 gap-2 @xl:grid-cols-3 @4xl:grid-cols-5">
          {langkah.map((u, i) => (
            <li key={u.kunci} className="relative min-w-0">
              <UbinAlur u={u} onPilih={onPilih} />
              {i < langkah.length - 1 && (
                <ArrowRight
                  aria-hidden="true"
                  className="absolute top-1/2 -right-2.5 z-10 hidden size-3 -translate-y-1/2 text-slate-300 @4xl:block"
                />
              )}
            </li>
          ))}
        </ol>
        <UbinAlur u={ubinTindakan} onPilih={onPilih} sorot={(tindakan?.length ?? 0) > 0} />
      </div>
    </nav>
  );
}
