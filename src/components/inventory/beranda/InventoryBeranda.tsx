"use client";

// Beranda Inventory (/ehis-inventory) — ringkasan kerja gudang & depo dari GET
// /inventory/dashboard/overview (ledger = sumber kebenaran, saldo = proyeksi):
// • 4 angka ringkasan (nilai stok · perlu pesan ulang · akan kedaluwarsa · barang tercatat), tiap
//   ubin menuju halaman yang merinci angkanya;
// • Perlu pesan ulang & Mendekati kedaluwarsa — saringan status / rentang hari (jumlah = total server);
// • Pergerakan terkini dari ledger; menu modul tersaring izin.
// Galat muat: data terakhir yang berhasil TETAP tampil + alert "Coba lagi"; bila belum pernah
// berhasil, kartu data disembunyikan (bukan "semua stok aman" palsu). Muat ulang lewat tombol atau
// otomatis saat tab kembali terlihat setelah > 1 menit.
// Komponen shadcn: Button · Card · Item · Badge · Skeleton · Empty · Alert.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PackagePlus, RotateCw, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCan } from "@/components/auth/Can";
import { useSkeletonDelay } from "@/components/master/shared";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { getInvOverview, type InvBerandaDTO } from "@/lib/api/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import { fmtJamSaja } from "./berandaShared";
import RingkasanStok from "./RingkasanStok";
import KartuReorder from "./KartuReorder";
import KartuKedaluwarsa from "./KartuKedaluwarsa";
import KartuPergerakan from "./KartuPergerakan";
import MenuInventory from "./MenuInventory";

interface Hasil {
  kunci: number;
  /** Waktu data terakhir yang BERHASIL dimuat (0 = belum pernah). */
  waktu: number;
  data: InvBerandaDTO | null;
  galat: string | null;
}

/** Muat ulang otomatis saat tab kembali terlihat bila data lebih tua dari ini. */
const BASI_MS = 60_000;

export default function InventoryBeranda() {
  const tunda = useSkeletonDelay(400);
  const can = useCan();
  const bolehMonitoring = can("inventory.monitoring", "read");
  const bolehBarang = can("inventory.barang", "read");
  const bolehTerima = can("inventory.pengiriman", "create");

  const [muat, setMuat] = useState(0);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const waktuRef = useRef(0);
  const memuat = hasil?.kunci !== muat;

  useEffect(() => {
    const ac = new AbortController();
    getInvOverview(ac.signal)
      .then((data) => {
        if (ac.signal.aborted) return;
        const waktu = Date.now();
        waktuRef.current = waktu;
        setHasil({ kunci: muat, waktu, data, galat: null });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        // Data terakhir yang berhasil dipertahankan; hanya galatnya yang diganti.
        setHasil((prev) => ({ kunci: muat, waktu: prev?.waktu ?? 0, data: prev?.data ?? null, galat: pesanGalat(e) }));
      });
    return () => ac.abort();
  }, [muat]);

  useEffect(() => {
    const onTerlihat = () => {
      if (document.visibilityState === "visible" && waktuRef.current > 0 && Date.now() - waktuRef.current > BASI_MS) {
        setMuat((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => document.removeEventListener("visibilitychange", onTerlihat);
  }, []);

  const ulang = () => {
    if (!memuat) setMuat((n) => n + 1);
  };

  const data = hasil?.data ?? null;
  const siap = tunda && data !== null;
  // Gagal sebelum pernah berhasil → tak ada data untuk ditampilkan (kartu data disembunyikan).
  const gagalTotal = tunda && hasil !== null && data === null;
  const sekarang = new Date(hasil?.waktu ?? 0);

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Warehouse className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Beranda Inventory</h1>
          <p className="text-xs text-muted-foreground">Stok lintas lokasi, peringatan pesan ulang dan kedaluwarsa, serta pergerakan terkini</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {hasil && hasil.waktu > 0 && (
              <>
                Diperbarui <time dateTime={new Date(hasil.waktu).toISOString()}>{fmtJamSaja(new Date(hasil.waktu))}</time>
              </>
            )}
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={ulang}
            aria-disabled={memuat}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> data beranda inventory</span>
          </Button>
          {bolehTerima && (
            <Button asChild size="xs">
              <Link href="/ehis-inventory/pengiriman">
                <PackagePlus aria-hidden="true" />
                Penerimaan barang
              </Link>
            </Button>
          )}
        </div>
      </header>

      {hasil?.galat && (
        <GalatSederhana
          judul={data ? "Gagal memperbarui — menampilkan data terakhir" : "Data inventory gagal dimuat"}
          pesan={hasil.galat}
          onUlang={ulang}
        />
      )}

      {gagalTotal ? (
        <div className="w-full max-w-xl">
          <MenuInventory />
        </div>
      ) : (
        <>
          <RingkasanStok siap={siap} kpi={data?.kpi ?? null} boleh={{ monitoring: bolehMonitoring, barang: bolehBarang }} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="flex min-w-0 flex-col gap-4">
              <KartuReorder siap={siap} rows={data?.lowStock ?? []} kpi={data?.kpi ?? null} bolehMonitoring={bolehMonitoring} />
              <KartuKedaluwarsa
                siap={siap}
                rows={data?.expiring ?? []}
                kpi={data?.kpi ?? null}
                sekarang={sekarang}
                bolehMonitoring={bolehMonitoring}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <KartuPergerakan siap={siap} rows={data?.recent ?? []} sekarang={sekarang} />
              <MenuInventory />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
