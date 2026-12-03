"use client";

// Daftar kode terurut iDRG / INA-CBG (satu jenis: diagnosa ATAU prosedur) — urutan = urutan kirim ke E-Klaim.
// • Diagnosa baris pertama = diagnosa utama (lencana "Utama"); "Jadikan utama" memindah ke atas.
// • Urut ulang: tombol Naikkan/Turunkan di baris, atau Alt+↑/↓ saat fokus di baris. Fokus TETAP di tombol
//   pemicu (dipulihkan sesudah render bila node berpindah) dan satu pengumuman ringkas dikirim ke
//   `role="status"` milik induk lewat `onUbah(…, pesan)` — daftar sendiri tidak `aria-live`.
// • Tombol di batas (naik di baris pertama) memakai aria-disabled, bukan disabled, supaya fokus tak hilang.
// • Prosedur: jumlah (notasi `+N`) dengan stepper; kode sama berulang = setting berbeda (C-T5).
// • Baris yang memicu temuan pra-cek disorot rose + kode temuannya; baris baru disorot teal sebentar.
// • INA-CBG: kode IM yang tidak berlaku (E2101) disorot rose; `tambahan` menaruh saran pengganti di baris.
// Komponen shadcn: Button · Badge (BadgeNada).

import { useLayoutEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Crown, Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { BadgeNada } from "../shared/klaimUi";
import { LABEL_JENIS, NAMA_SISTEM, pindah, settingKe, type BarisKode, type JenisKode, type SistemKoding } from "./kodingDraft";

type AksiFokus = "naik" | "turun" | "hapus" | "utama";

/** Asal baris untuk ditampilkan: iDRG = kode RME; INA-CBG = hasil import / pengganti kode IM / koder. */
function asalBaris(b: BarisKode, sistem: SistemKoding): string {
  if (!b.sumberKlinis) return "Ditambah koder";
  if (sistem === "idrg") return `Dari RME ${b.sumberKlinis}`;
  return b.sumberKlinis === b.kode ? "Dari import iDRG" : `Pengganti ${b.sumberKlinis}`;
}

export default function DaftarKode({
  idBase,
  idCari,
  sistem = "idrg",
  jenis,
  baris,
  bolehUbah,
  temuan,
  baru,
  tambahan,
  onUbah,
}: {
  idBase: string;
  /** id pemicu pencarian — sasaran fokus bila daftar kosong sesudah hapus. */
  idCari: string;
  sistem?: SistemKoding;
  jenis: JenisKode;
  baris: BarisKode[];
  bolehUbah: boolean;
  /** kode → daftar kode temuan pra-cek yang dipicunya. */
  temuan: Map<string, string[]>;
  /** Kunci baris yang baru ditambah (disorot sebentar). */
  baru: string | null;
  /** Isi tambahan selebar baris (mis. saran pengganti kode IM). */
  tambahan?: (b: BarisKode, i: number) => ReactNode;
  onUbah: (next: BarisKode[], pesan: string) => void;
}) {
  const [fokus, setFokus] = useState<{ kunci: string | null; aksi: AksiFokus; ke: number } | null>(null);
  const label = LABEL_JENIS[sistem][jenis];

  // Pulihkan fokus ke kontrol pemicu sesudah urutan berubah (React bisa memindah node yang sedang fokus).
  useLayoutEffect(() => {
    if (!fokus) return;
    const el = fokus.kunci ? document.getElementById(`${idBase}-${fokus.kunci}-${fokus.aksi}`) : null;
    (el ?? document.getElementById(idCari))?.focus();
  }, [fokus, idBase, idCari]);

  const fokuskan = (kunci: string | null, aksi: AksiFokus) => setFokus((p) => ({ kunci, aksi, ke: (p?.ke ?? 0) + 1 }));

  const geser = (i: number, arah: -1 | 1, aksi: AksiFokus) => {
    const ke = i + arah;
    if (ke < 0 || ke >= baris.length) return;
    const b = baris[i];
    const next = pindah(baris, i, ke);
    const utamaBaru = jenis === "dx" && ke === 0;
    onUbah(next, `${b.kode} dipindah ke urutan ${ke + 1} dari ${baris.length}${utamaBaru ? ", jadi diagnosa utama" : ""}`);
    fokuskan(b.kunci, aksi);
  };

  const jadikanUtama = (i: number) => {
    const b = baris[i];
    onUbah(pindah(baris, i, 0), `${b.kode} jadi diagnosa utama`);
    fokuskan(b.kunci, "naik");
  };

  const hapus = (i: number) => {
    const b = baris[i];
    const next = baris.filter((_, j) => j !== i);
    const pengganti = next[i] ?? next[i - 1] ?? null;
    const tambahan = jenis === "dx" && i === 0 && next[0] ? `; ${next[0].kode} kini diagnosa utama` : "";
    onUbah(next, `${b.kode} dihapus dari ${label.tunggal}${tambahan}`);
    fokuskan(pengganti?.kunci ?? null, "hapus");
  };

  const ubahJumlah = (i: number, delta: number) => {
    const b = baris[i];
    const jumlah = Math.min(99, Math.max(1, b.jumlah + delta));
    if (jumlah === b.jumlah) return;
    onUbah(
      baris.map((x, j) => (j === i ? { ...x, jumlah } : x)),
      `Jumlah ${b.kode} jadi ${jumlah}`,
    );
  };

  const onKeyBaris = (e: KeyboardEvent<HTMLLIElement>, i: number) => {
    if (!bolehUbah || !e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    geser(i, e.key === "ArrowUp" ? -1 : 1, e.key === "ArrowUp" ? "naik" : "turun");
  };

  if (baris.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-muted-foreground">
        {jenis === "px"
          ? "Belum ada prosedur. Rawat jalan tanpa tindakan boleh tanpa prosedur."
          : sistem === "idrg"
            ? "Belum ada diagnosa. Tambahkan dari saran rekam medis atau cari kode — diagnosa pertama jadi diagnosa utama."
            : "Belum ada diagnosa INA-CBG. Cari kode ICD-10 2010 — diagnosa pertama jadi diagnosa utama."}
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-1.5" aria-label={`${label.jamak} ${NAMA_SISTEM[sistem]} terurut`}>
      {baris.map((b, i) => {
        const kodeTemuan = temuan.get(b.kode) ?? [];
        const setting = jenis === "px" ? settingKe(baris, i) : null;
        const utama = jenis === "dx" && i === 0;
        const idTombol = (a: AksiFokus) => `${idBase}-${b.kunci}-${a}`;
        const imInacbg = sistem === "inacbg" && b.tidakBerlakuInacbg;
        const isiTambahan = tambahan?.(b, i);
        return (
          <li
            key={b.kunci}
            onKeyDown={(e) => onKeyBaris(e, i)}
            className={cn(
              "group/baris flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-lg px-2.5 py-2 transition-colors duration-500",
              kodeTemuan.length > 0 || imInacbg
                ? "bg-rose-50 ring-1 ring-rose-200"
                : b.kunci === baru
                  ? "bg-teal-50 ring-1 ring-teal-200"
                  : utama
                    ? "bg-teal-50/40 ring-1 ring-teal-100"
                    : "bg-slate-50",
            )}
          >
            <span
              className={cn(
                "flex h-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
                utama ? "bg-teal-600 text-white" : "min-w-5 bg-white text-slate-600 ring-1 ring-slate-200",
              )}
            >
              {utama ? "Utama" : i + 1}
              <span className="sr-only">{utama ? " (urutan 1)" : `. ${label.tunggal}`}</span>
            </span>

            <span className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
              <span className="flex min-w-0 items-baseline gap-2 text-xs">
                <span className={cn("shrink-0 font-semibold tabular-nums", imInacbg ? "text-rose-900" : "text-teal-900")}>{b.kode}</span>
                <span className="min-w-0 truncate" title={b.deskripsi}>
                  {b.deskripsi}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                <span className="tabular-nums">{asalBaris(b, sistem)}</span>
                {setting !== null && <BadgeNada tone="sky">Setting ke-{setting}</BadgeNada>}
                {b.tidakBerlakuInacbg &&
                  (imInacbg ? (
                    <BadgeNada tone="rose" className="tabular-nums">
                      Tidak berlaku INA-CBG · E2101
                    </BadgeNada>
                  ) : (
                    <BadgeNada tone="amber">Tak berlaku INA-CBG</BadgeNada>
                  ))}
                {kodeTemuan.map((t) => (
                  <BadgeNada key={t} tone="rose" className="tabular-nums">
                    Pra-cek {t}
                  </BadgeNada>
                ))}
              </span>
            </span>

            {jenis === "px" && (
              <span className="flex shrink-0 items-center gap-0.5 rounded-md bg-white px-0.5 ring-1 ring-slate-200">
                {bolehUbah && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-disabled={b.jumlah <= 1 || undefined}
                    onClick={() => ubahJumlah(i, -1)}
                    className="aria-disabled:opacity-40"
                  >
                    <Minus aria-hidden="true" />
                    <span className="sr-only">Kurangi jumlah {b.kode}</span>
                  </Button>
                )}
                <span className="min-w-6 text-center text-xs font-medium tabular-nums">
                  <span className="sr-only">Jumlah </span>
                  {b.jumlah}×
                </span>
                {bolehUbah && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-disabled={b.jumlah >= 99 || undefined}
                    onClick={() => ubahJumlah(i, 1)}
                    className="aria-disabled:opacity-40"
                  >
                    <Plus aria-hidden="true" />
                    <span className="sr-only">Tambah jumlah {b.kode}</span>
                  </Button>
                )}
              </span>
            )}

            {bolehUbah && (
              <span className="ml-auto flex shrink-0 items-center gap-0.5">
                {jenis === "dx" && !utama && (
                  <Button
                    id={idTombol("utama")}
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => jadikanUtama(i)}
                    className="text-teal-800 hover:bg-teal-100/60"
                  >
                    <Crown aria-hidden="true" />
                    Utama<span className="sr-only">kan {b.kode}</span>
                  </Button>
                )}
                <Button
                  id={idTombol("naik")}
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-disabled={i === 0 || undefined}
                  onClick={() => geser(i, -1, "naik")}
                  className="text-muted-foreground hover:text-foreground aria-disabled:opacity-30"
                >
                  <ArrowUp aria-hidden="true" />
                  <span className="sr-only">Naikkan {b.kode}</span>
                </Button>
                <Button
                  id={idTombol("turun")}
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-disabled={i === baris.length - 1 || undefined}
                  onClick={() => geser(i, 1, "turun")}
                  className="text-muted-foreground hover:text-foreground aria-disabled:opacity-30"
                >
                  <ArrowDown aria-hidden="true" />
                  <span className="sr-only">Turunkan {b.kode}</span>
                </Button>
                <Button
                  id={idTombol("hapus")}
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => hapus(i)}
                  className="text-muted-foreground hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 aria-hidden="true" />
                  <span className="sr-only">Hapus {b.kode}</span>
                </Button>
              </span>
            )}

            {isiTambahan && <div className="basis-full">{isiTambahan}</div>}
          </li>
        );
      })}
    </ol>
  );
}
