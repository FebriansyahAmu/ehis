"use client";

// Pengiriman (/ehis-inventory/pengiriman) — Penerimaan barang dari rekanan (GRN → movement IN) dan
// Transfer antar lokasi (reservasi → movement TRANSFER, FEFO).
// • Tab Penerimaan | Transfer (Radix Tabs, aktivasi manual karena memilih tab mengubah URL) dengan
//   jumlah draf yang menunggu posting. `?tab=` & `?dok=` disinkronkan lewat history.replaceState —
//   form "baru" kembali ke sini dengan `?dok=` agar draf yang baru dibuat langsung terbuka.
// • Per tab: ubin status = saringan, cari, tabel, muat lebih lama (cursor).
// • Detail = Sheet kanan (dimuat ulang dari server), posting/batal lewat dialog konfirmasi; baris
//   daftar diperbarui di tempat.
// • Galat muat: data terakhir tetap tampil + "Coba lagi"; muat ulang lewat tombol atau otomatis saat
//   tab peramban kembali terlihat setelah > 1 menit.
// Komponen shadcn: Tabs · Button · Card · Sheet · Dialog · Badge · Input · Skeleton · Empty · Alert.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, Inbox, Plus, RotateCw, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCan } from "@/components/auth/Can";
import { useSkeletonDelay } from "@/components/master/shared";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { listReceipts } from "@/lib/api/inventory/receipt";
import { listTransfers } from "@/lib/api/inventory/transfer";
import { cn } from "@/lib/ui/utils";
import { angka, fmtJamSaja } from "../beranda/berandaShared";
import DetailDokumen, { type Dokumen } from "./DetailDokumen";
import PanelDokumen, { TEKS_PENGIRIMAN } from "./PanelDokumen";
import { TabelPenerimaan, TabelTransfer } from "./TabelDokumen";
import { useDaftarDokumen } from "./useDaftarDokumen";
import { HREF_BARU, cocokPenerimaan, cocokTransfer, isJenisDok, masihDraf, type JenisDok } from "./pengirimanShared";

const BASI_MS = 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function Pengiriman({ tabAwal, dokAwal }: { tabAwal?: string; dokAwal?: string }) {
  const tunda = useSkeletonDelay(400);
  const can = useCan();
  const bolehBuat = can("inventory.pengiriman", "create");
  const bolehUbah = can("inventory.pengiriman", "update");

  const [tab, setTab] = useState<JenisDok>(isJenisDok(tabAwal) ? tabAwal : "penerimaan");
  const [buka, setBuka] = useState<{ jenis: JenisDok; id: string } | null>(() =>
    dokAwal && UUID.test(dokAwal) ? { jenis: isJenisDok(tabAwal) ? tabAwal : "penerimaan", id: dokAwal } : null,
  );

  const penerimaan = useDaftarDokumen(listReceipts);
  const transfer = useDaftarDokumen(listTransfers);
  const aktif = tab === "penerimaan" ? penerimaan : transfer;
  const { ulang: ulangTerima, waktuRef: waktuTerima } = penerimaan;
  const { ulang: ulangTransfer, waktuRef: waktuTransfer } = transfer;
  const memuat = penerimaan.memuat || transfer.memuat;

  const ulang = useCallback(() => {
    ulangTerima();
    ulangTransfer();
  }, [ulangTerima, ulangTransfer]);

  useEffect(() => {
    const onTerlihat = () => {
      if (document.visibilityState !== "visible") return;
      const sekarang = Date.now();
      if (waktuTerima.current > 0 && sekarang - waktuTerima.current > BASI_MS) ulangTerima();
      if (waktuTransfer.current > 0 && sekarang - waktuTransfer.current > BASI_MS) ulangTransfer();
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => document.removeEventListener("visibilitychange", onTerlihat);
  }, [ulangTerima, ulangTransfer, waktuTerima, waktuTransfer]);

  // `?tab=` & `?dok=` — riwayat diganti, bukan ditambah.
  const idBuka = buka?.id ?? null;
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    if (idBuka) url.searchParams.set("dok", idBuka);
    else url.searchParams.delete("dok");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [tab, idBuka]);

  const gantiTab = (v: string) => {
    if (isJenisDok(v)) setTab(v);
  };
  const { ganti: gantiTerima } = penerimaan;
  const { ganti: gantiTransfer } = transfer;
  const berubah = useCallback(
    (dok: Dokumen) => {
      if (dok.jenis === "penerimaan") gantiTerima(dok.d);
      else gantiTransfer(dok.d);
    },
    [gantiTerima, gantiTransfer],
  );

  const draf = (items: readonly { status: Parameters<typeof masihDraf>[0] }[] | null) => (items ? items.filter((d) => masihDraf(d.status)).length : 0);
  const waktu = aktif.waktu;

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Truck className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Pengiriman</h1>
          <p className="text-xs text-muted-foreground">Penerimaan barang dari rekanan dan transfer stok antar gudang / depo farmasi</p>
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
            Muat ulang<span className="sr-only"> daftar pengiriman</span>
          </Button>
          {bolehBuat && (
            <Button asChild size="xs">
              <Link href={HREF_BARU[tab]}>
                <Plus aria-hidden="true" />
                {tab === "penerimaan" ? "Penerimaan baru" : "Transfer baru"}
              </Link>
            </Button>
          )}
        </div>
      </header>

      {aktif.galat && (
        <GalatSederhana
          judul={aktif.items ? "Gagal memperbarui — menampilkan data terakhir" : "Daftar dokumen gagal dimuat"}
          pesan={aktif.galat}
          onUlang={ulang}
        />
      )}

      <Tabs value={tab} onValueChange={gantiTab} activationMode="manual" className="gap-4">
        <div className="-mb-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsList variant="line" aria-label="Jenis dokumen pengiriman" className="w-max gap-1">
            {(
              [
                ["penerimaan", "Penerimaan", Inbox, draf(penerimaan.items)],
                ["transfer", "Transfer", ArrowRightLeft, draf(transfer.items)],
              ] as const
            ).map(([k, label, Ikon, n]) => (
              <TabsTrigger
                key={k}
                value={k}
                className={cn(
                  "flex-none px-2.5 text-xs text-muted-foreground hover:text-foreground",
                  "data-[state=active]:text-emerald-800",
                  // Penanda tab aktif = garis bawah dari BORDER pseudo-elemen (tetap terlihat di forced-colors).
                  "after:h-0 after:border-b-2 after:border-emerald-600 after:bg-transparent",
                )}
              >
                <Ikon className="size-3.5" aria-hidden="true" />
                {label}
                {n > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800 tabular-nums">
                    {angka(n)}
                    <span className="sr-only"> menunggu posting</span>
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="penerimaan" forceMount className="data-[state=inactive]:hidden">
          <PanelDokumen
            teks={TEKS_PENGIRIMAN.penerimaan}
            ikon={Inbox}
            siap={tunda && penerimaan.items !== null}
            items={penerimaan.items ?? []}
            adaLagi={penerimaan.adaLagi}
            memuatLagi={penerimaan.memuatLagi}
            galatLagi={penerimaan.galatLagi}
            onLebih={() => void penerimaan.lebih()}
            cocok={cocokPenerimaan}
            tabel={(rows, caption) => <TabelPenerimaan rows={rows} caption={caption} onBuka={(id) => setBuka({ jenis: "penerimaan", id })} />}
            bolehBuat={bolehBuat}
          />
        </TabsContent>
        <TabsContent value="transfer" forceMount className="data-[state=inactive]:hidden">
          <PanelDokumen
            teks={TEKS_PENGIRIMAN.transfer}
            ikon={ArrowRightLeft}
            siap={tunda && transfer.items !== null}
            items={transfer.items ?? []}
            adaLagi={transfer.adaLagi}
            memuatLagi={transfer.memuatLagi}
            galatLagi={transfer.galatLagi}
            onLebih={() => void transfer.lebih()}
            cocok={cocokTransfer}
            tabel={(rows, caption) => <TabelTransfer rows={rows} caption={caption} onBuka={(id) => setBuka({ jenis: "transfer", id })} />}
            bolehBuat={bolehBuat}
          />
        </TabsContent>
      </Tabs>

      <DetailDokumen buka={buka} onTutup={() => setBuka(null)} onBerubah={berubah} bolehUbah={bolehUbah} />
    </div>
  );
}
