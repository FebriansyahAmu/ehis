"use client";

// Aksi per klaim (C-A05 kirim ulang data · C-A13 kirim · C-A15 status BPJS · C-A16 tarik · C-A18 hapus).
// Satu sumber aturan "aksi apa boleh di tahap apa" untuk menu baris tabel DAN kaki Sheet pratinjau:
//   • Kirim ke pusat data  — hanya tahap Final (siap kirim).
//   • Catat status BPJS    — hanya sesudah Terkirim (status BPJS memang baru ada sesudah kirim, C-SM).
//   • Kirim ulang data     — sebelum final; jadi aksi utama bila data EHIS berubah (basi, EKL-FR-B8).
//   • Hapus klaim          — hanya klaim yang belum diproses (Draft, belum di-grouping — EKL-FR-E6).
//   • Tarik dari E-Klaim   — selalu (sinkron baca, gerbang lihat).
// "Buka ruang kerja koding" = tautan ke /ehis-eklaim/klaim/[id] (koding & grouping iDRG).
// Menu = shadcn DropdownMenu (Radix: tombol pemicu biasa, panah atas/bawah, Esc menutup & fokus
// kembali ke pemicu). Pemicu bernama "Aksi klaim <nama>" — tidak bergantung pada ikon.
// Komponen shadcn: DropdownMenu · Button · Spinner.

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ClipboardPen, CloudDownload, Eye, FileCode2, MoreHorizontal, RefreshCw, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import type { KlaimListItemDTO } from "@/lib/schemas/eklaim/klaim";

export type JenisAksi = "kirim" | "status" | "kirim_ulang" | "tarik" | "hapus";

/** Hak aksi per klaim — sama dengan gate RBAC route BFF (tarik cukup eklaim.view:read). */
export interface IzinAksi {
  /** eklaim.koding:update — kirim ulang data klaim. */
  kirimUlang: boolean;
  /** eklaim.monitor:update — catat status verifikasi BPJS. */
  status: boolean;
  /** eklaim.final:update — hapus klaim yang belum diproses. */
  hapus: boolean;
  /** eklaim.kirim:create — kirim ke pusat data. */
  kirim: boolean;
}

export const AKSI_INFO: Record<JenisAksi, { label: string; Ikon: LucideIcon }> = {
  kirim: { label: "Kirim ke pusat data", Ikon: Send },
  status: { label: "Catat status BPJS", Ikon: ClipboardPen },
  kirim_ulang: { label: "Kirim ulang data klaim", Ikon: RefreshCw },
  tarik: { label: "Tarik dari E-Klaim", Ikon: CloudDownload },
  hapus: { label: "Hapus klaim", Ikon: Trash2 },
};

type KlaimAksi = Pick<KlaimListItemDTO, "tahap" | "idrg" | "basi" | "statusBpjs">;

/** Aksi yang tersedia untuk klaim ini, urut seperti di menu (hapus selalu terakhir). */
export function aksiUntuk(k: KlaimAksi, izin: IzinAksi): JenisAksi[] {
  const a: JenisAksi[] = [];
  if (izin.kirim && k.tahap === "Final") a.push("kirim");
  if (izin.status && k.tahap === "Terkirim") a.push("status");
  if (izin.kirimUlang && k.tahap !== "Final" && k.tahap !== "Terkirim") a.push("kirim_ulang");
  a.push("tarik");
  if (izin.hapus && k.tahap === "Draft" && !k.idrg) a.push("hapus");
  return a;
}

/** Aksi yang ditonjolkan (tombol utama di pratinjau) — null bila tidak ada yang mendesak. */
export function aksiUtama(k: KlaimAksi, izin: IzinAksi): JenisAksi | null {
  const a = aksiUntuk(k, izin);
  if (a.includes("kirim")) return "kirim";
  if (k.basi.ya && a.includes("kirim_ulang")) return "kirim_ulang";
  if (a.includes("status")) return "status";
  return null;
}

export function MenuAksiKlaim({
  klaim,
  izin,
  sibuk,
  onLihat,
  onAksi,
}: {
  klaim: KlaimListItemDTO;
  izin: IzinAksi;
  /** Aksi langsung (kirim ulang / tarik) sedang berjalan untuk klaim ini. */
  sibuk: boolean;
  onLihat: () => void;
  onAksi: (aksi: JenisAksi) => void;
}) {
  const aksi = aksiUntuk(klaim, izin);
  const biasa = aksi.filter((a) => a !== "hapus");
  const bisaHapus = aksi.includes("hapus");

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-busy={sibuk || undefined}
          className="text-muted-foreground hover:text-foreground aria-expanded:bg-slate-100 aria-expanded:text-foreground"
        >
          {sibuk ? <Spinner className="size-3" aria-hidden="true" /> : <MoreHorizontal aria-hidden="true" />}
          <span className="sr-only">
            Aksi klaim {klaim.pasien.nama}
            {sibuk ? " (sedang diproses)" : ""}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent data-accent="teal" align="end" className="min-w-52">
        <DropdownMenuItem onSelect={onLihat} className="text-xs">
          <Eye aria-hidden="true" />
          Lihat ringkasan klaim
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="text-xs">
          <Link href={`/ehis-eklaim/klaim/${encodeURIComponent(klaim.id)}`}>
            <FileCode2 aria-hidden="true" />
            Buka ruang kerja koding
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {biasa.map((a) => {
          const { label, Ikon } = AKSI_INFO[a];
          return (
            <DropdownMenuItem key={a} disabled={sibuk} onSelect={() => onAksi(a)} className="text-xs">
              <Ikon aria-hidden="true" />
              {label}
            </DropdownMenuItem>
          );
        })}
        {bisaHapus && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={sibuk} onSelect={() => onAksi("hapus")} className="text-xs">
              <Trash2 aria-hidden="true" />
              Hapus klaim…
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
