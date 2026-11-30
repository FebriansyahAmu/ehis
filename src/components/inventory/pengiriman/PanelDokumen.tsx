"use client";

// Panel daftar dokumen inventory (generik: Penerimaan, Transfer, Distribusi — teks lewat prop): ubin
// status (menunggu · selesai · dibatalkan) = saringan sekaligus ringkasan, cari, tabel, dan
// "Muat dokumen lebih lama" (cursor). Angka ubin dihitung dari dokumen yang sudah dimuat — bila
// masih ada halaman lain, keterangannya menyebut itu.
// Komponen shadcn: Card · Button · Input (KolomSaring) · Skeleton · Empty.

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { History, Plus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, KolomSaring } from "@/components/bpjs/shared/vclaimUi";
import { DOT } from "@/components/bpjs/shared/badge";
import { cn } from "@/lib/ui/utils";
import { angka } from "../beranda/berandaShared";
import { HREF_BARU, cocokStatus, type DocStatus, type JenisDok, type SaringStatus } from "./pengirimanShared";

type KunciUbin = Exclude<SaringStatus, "semua">;
const UBIN: { k: KunciUbin; tone: "amber" | "emerald" | "rose" }[] = [
  { k: "menunggu", tone: "amber" },
  { k: "Selesai", tone: "emerald" },
  { k: "Dibatalkan", tone: "rose" },
];

export interface TeksPanel {
  judul: string;
  deskripsi: string;
  cari: string;
  kosong: string;
  kosongKet: string;
  baru: string;
  hrefBaru: string;
  /** Label & keterangan tiap ubin status. */
  ubin: Record<KunciUbin, { label: string; ket: string }>;
}

const BATAL = { label: "Dibatalkan", ket: "Tanpa dampak stok" };

export const TEKS_PENGIRIMAN: Record<JenisDok, TeksPanel> = {
  penerimaan: {
    judul: "Penerimaan dari rekanan",
    deskripsi: "Draf penerimaan belum menambah stok sampai diposting",
    cari: "Cari no. dokumen, rekanan, surat jalan, barang, atau batch…",
    kosong: "Belum ada penerimaan",
    kosongKet: "Catat barang yang datang dari rekanan sesuai surat jalan.",
    baru: "Penerimaan baru",
    hrefBaru: HREF_BARU.penerimaan,
    ubin: { menunggu: { label: "Menunggu posting", ket: "Stok belum bertambah" }, Selesai: { label: "Diposting", ket: "Stok sudah diperbarui" }, Dibatalkan: BATAL },
  },
  transfer: {
    judul: "Transfer antar lokasi",
    deskripsi: "Draf transfer mereservasi stok sumber sampai diposting atau dibatalkan",
    cari: "Cari no. dokumen, lokasi, petugas, atau barang…",
    kosong: "Belum ada transfer",
    kosongKet: "Pindahkan stok antar gudang dan depo farmasi.",
    baru: "Transfer baru",
    hrefBaru: HREF_BARU.transfer,
    ubin: { menunggu: { label: "Menunggu posting", ket: "Stok sumber direservasi" }, Selesai: { label: "Diposting", ket: "Stok sudah diperbarui" }, Dibatalkan: BATAL },
  },
};

export default function PanelDokumen<T extends { id: string; status: DocStatus }>({
  teks,
  ikon,
  siap,
  items,
  adaLagi,
  memuatLagi,
  galatLagi,
  onLebih,
  cocok,
  tabel,
  bolehBuat,
}: {
  teks: TeksPanel;
  ikon: LucideIcon;
  siap: boolean;
  items: readonly T[];
  adaLagi: boolean;
  memuatLagi: boolean;
  galatLagi: string | null;
  onLebih: () => void;
  cocok: (d: T, q: string) => boolean;
  tabel: (rows: readonly T[], caption: string) => ReactNode;
  bolehBuat: boolean;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<SaringStatus>("semua");

  const jumlah = (s: SaringStatus) => items.filter((d) => cocokStatus(d.status, s)).length;
  const tersaring = items.filter((d) => cocokStatus(d.status, status) && cocok(d, q));
  const reset = () => {
    setQ("");
    setStatus("semua");
  };

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul={teks.judul} deskripsi={teks.deskripsi} />

        {!siap ? (
          <div className="px-4">
            <KerangkaDaftar baris={5} tinggi="h-12" />
          </div>
        ) : items.length === 0 ? (
          <KosongData ikon={ikon} judul={teks.kosong} deskripsi={teks.kosongKet}>
            {bolehBuat && (
              <Button asChild size="xs">
                <Link href={teks.hrefBaru}>
                  <Plus aria-hidden="true" />
                  {teks.baru}
                </Link>
              </Button>
            )}
          </KosongData>
        ) : (
          <>
            <div role="group" aria-label="Saring status dokumen" className="grid grid-cols-3 gap-2 px-4">
              {UBIN.map((u) => {
                const n = jumlah(u.k);
                const aktif = status === u.k;
                return (
                  <button
                    key={u.k}
                    type="button"
                    aria-pressed={aktif}
                    onClick={() => setStatus(aktif ? "semua" : u.k)}
                    className={cn(
                      "relative flex min-w-0 flex-col items-start gap-0.5 rounded-xl bg-slate-50 px-3 py-2.5 text-left transition-colors outline-none hover:bg-slate-100",
                      "focus-visible:ring-2 focus-visible:ring-emerald-600",
                      // Penanda terpilih = garis bawah dari BORDER (tetap tampil di forced-colors), bukan warna saja.
                      "after:absolute after:inset-x-3 after:bottom-0 after:border-b-2 after:border-transparent",
                      "aria-pressed:bg-emerald-50/70 aria-pressed:after:border-emerald-600",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT[u.tone])} />
                      <span className="truncate">{teks.ubin[u.k].label}</span>
                    </span>
                    <span className={cn("text-sm font-semibold tabular-nums", n === 0 && "text-muted-foreground", u.k === "menunggu" && n > 0 && "text-amber-800")}>
                      {angka(n)}
                    </span>
                    <span className="hidden truncate text-[11px] text-muted-foreground sm:block">{teks.ubin[u.k].ket}</span>
                  </button>
                );
              })}
            </div>

            <search aria-label={`Cari ${teks.judul.toLowerCase()}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4">
              <KolomSaring id={`${id}-cari`} value={q} onChange={setQ} label={`Cari ${teks.judul.toLowerCase()}`} placeholder={teks.cari} />
            </search>

            <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
              {tersaring.length === items.length ? `${angka(items.length)} dokumen` : `${angka(tersaring.length)} dari ${angka(items.length)} dokumen`}
              {adaLagi && " terbaru yang dimuat"}
            </p>

            {tersaring.length === 0 ? (
              <SaringKosong pesan="Tidak ada dokumen yang cocok dengan pencarian atau saringan ini." onReset={reset} />
            ) : (
              <div className="px-2">{tabel(tersaring, `${teks.judul}, terbaru dulu`)}</div>
            )}

            {adaLagi && (
              <div className="flex flex-col items-center gap-1 px-4">
                <Button variant="secondary" size="xs" onClick={onLebih} aria-disabled={memuatLagi} className="aria-disabled:cursor-wait aria-disabled:opacity-60">
                  {memuatLagi ? <Spinner aria-hidden="true" className="size-3" /> : <History aria-hidden="true" />}
                  {memuatLagi ? "Memuat…" : "Muat dokumen lebih lama"}
                </Button>
                {galatLagi && <p className="text-[11px] text-rose-700">Gagal memuat: {galatLagi}</p>}
              </div>
            )}
          </>
        )}
      </section>
    </Card>
  );
}
