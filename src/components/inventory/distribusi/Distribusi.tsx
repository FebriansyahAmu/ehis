"use client";

// Distribusi (/ehis-inventory/distribusi) — permintaan barang (amprahan) unit/depo ke gudang/depo
// farmasi. Diajukan = stok pemberi direservasi; diproses = stok pindah ke unit peminta (FEFO).
// • Ubin status (Menunggu diproses · Selesai · Dibatalkan) = saringan, cari, tabel, muat lebih lama.
// • Detail = Sheet kanan (`?dok=` disinkronkan lewat history.replaceState — form "baru" kembali ke
//   sini dengan `?dok=` agar permintaan yang baru diajukan langsung terbuka), proses/batal lewat
//   dialog konfirmasi; baris daftar diperbarui di tempat.
// • Galat muat: data terakhir tetap tampil + "Coba lagi"; muat ulang lewat tombol atau otomatis saat
//   tab peramban kembali terlihat setelah > 1 menit.
// Komponen shadcn: Button · Card · Sheet · Dialog · Badge · Input · Skeleton · Empty · Alert.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, RotateCw, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCan } from "@/components/auth/Can";
import { useSkeletonDelay } from "@/components/master/shared";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { listDistribusi } from "@/lib/api/inventory/distribusi";
import { cn } from "@/lib/ui/utils";
import { fmtJamSaja } from "../beranda/berandaShared";
import PanelDokumen, { type TeksPanel } from "../pengiriman/PanelDokumen";
import { useDaftarDokumen } from "../pengiriman/useDaftarDokumen";
import DetailDistribusi from "./DetailDistribusi";
import TabelDistribusi from "./TabelDistribusi";
import { HREF_BARU, cocokDistribusi } from "./distribusiShared";

const BASI_MS = 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TEKS: TeksPanel = {
  judul: "Permintaan distribusi",
  deskripsi: "Permintaan mereservasi stok pemberi sampai diproses atau dibatalkan",
  cari: "Cari no. permintaan, unit, pemohon, atau barang…",
  kosong: "Belum ada permintaan distribusi",
  kosongKet: "Ajukan permintaan barang dari unit atau depo ke gudang farmasi.",
  baru: "Permintaan baru",
  hrefBaru: HREF_BARU,
  ubin: {
    menunggu: { label: "Menunggu diproses", ket: "Stok pemberi direservasi" },
    Selesai: { label: "Selesai", ket: "Barang sudah dikeluarkan" },
    Dibatalkan: { label: "Dibatalkan", ket: "Reservasi dilepas" },
  },
};

export default function Distribusi({ dokAwal }: { dokAwal?: string }) {
  const tunda = useSkeletonDelay(400);
  const can = useCan();
  const bolehBuat = can("inventory.distribusi", "create");
  const bolehUbah = can("inventory.distribusi", "update");

  const [buka, setBuka] = useState<string | null>(() => (dokAwal && UUID.test(dokAwal) ? dokAwal : null));
  const daftar = useDaftarDokumen(listDistribusi);
  const { ulang, waktuRef, ganti, memuat, waktu } = daftar;

  useEffect(() => {
    const onTerlihat = () => {
      if (document.visibilityState === "visible" && waktuRef.current > 0 && Date.now() - waktuRef.current > BASI_MS) ulang();
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => document.removeEventListener("visibilitychange", onTerlihat);
  }, [ulang, waktuRef]);

  // `?dok=` — riwayat diganti, bukan ditambah.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (buka) url.searchParams.set("dok", buka);
    else url.searchParams.delete("dok");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [buka]);

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Share2 className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Distribusi</h1>
          <p className="text-xs text-muted-foreground">Permintaan barang (amprahan) unit dan depo ke gudang farmasi, diproses dengan FEFO</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {waktu > 0 && (
              <>
                Diperbarui <time dateTime={new Date(waktu).toISOString()}>{fmtJamSaja(new Date(waktu))}</time>
              </>
            )}
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => !memuat && ulang()}
            aria-disabled={memuat}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> daftar permintaan</span>
          </Button>
          {bolehBuat && (
            <Button asChild size="xs">
              <Link href={HREF_BARU}>
                <Plus aria-hidden="true" />
                Permintaan baru
              </Link>
            </Button>
          )}
        </div>
      </header>

      {daftar.galat && (
        <GalatSederhana
          judul={daftar.items ? "Gagal memperbarui — menampilkan data terakhir" : "Daftar permintaan gagal dimuat"}
          pesan={daftar.galat}
          onUlang={ulang}
        />
      )}

      <PanelDokumen
        teks={TEKS}
        ikon={Share2}
        siap={tunda && daftar.items !== null}
        items={daftar.items ?? []}
        adaLagi={daftar.adaLagi}
        memuatLagi={daftar.memuatLagi}
        galatLagi={daftar.galatLagi}
        onLebih={() => void daftar.lebih()}
        cocok={cocokDistribusi}
        tabel={(rows, caption) => <TabelDistribusi rows={rows} caption={caption} onBuka={setBuka} />}
        bolehBuat={bolehBuat}
      />

      <DetailDistribusi idBuka={buka} onTutup={() => setBuka(null)} onBerubah={ganti} bolehUbah={bolehUbah} bolehBuat={bolehBuat} />
    </div>
  );
}
