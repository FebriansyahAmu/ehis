"use client";

// Monitoring Stok (/ehis-inventory/monitoring) — pemantauan lintas lokasi dari GET
// /inventory/dashboard/monitoring (ledger = sumber kebenaran, saldo = proyeksi):
// • Lingkup lokasi (Semua / per lokasi) berlaku untuk ubin, Pesan ulang, dan Kedaluwarsa; angka
//   dihitung di klien dari daftar LENGKAP server, jadi selalu cocok dengan isi tabel.
// • Tiga ubin ringkasan = tab (Radix Tabs, aktivasi manual karena memilih tab mengubah URL):
//   Perlu pesan ulang · Akan kedaluwarsa · Nilai & perputaran. Baris tab digulir mendatar bila tak
//   muat (tidak dilipat), tab terpilih digulir ke tampilan.
// • `?tampil=` & `?lokasi=` disinkronkan lewat history.replaceState (tautan Beranda membuka tab
//   yang sesuai). Lokasi di URL yang tak dikenal → semua lokasi.
// • Galat muat: data terakhir yang berhasil TETAP tampil + "Coba lagi"; muat ulang lewat tombol
//   atau otomatis saat tab peramban kembali terlihat setelah > 1 menit.
// Komponen shadcn: Tabs · Button · Card · Badge · Input · Skeleton · Empty · Alert.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CalendarClock, Gauge, RotateCw, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCan } from "@/components/auth/Can";
import { useSkeletonDelay } from "@/components/master/shared";
import { SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { getInvMonitoring, type InvMonitoringDTO } from "@/lib/api/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import { angka, fmtJamSaja, rpRingkas } from "../beranda/berandaShared";
import { SEMUA, denganSisa, isTampil, type Tampil } from "./monitoringShared";
import PanelPesanUlang from "./PanelPesanUlang";
import PanelKedaluwarsa from "./PanelKedaluwarsa";
import PanelNilai, { type LokasiNilai } from "./PanelNilai";

interface Hasil {
  kunci: number;
  /** Waktu data terakhir yang BERHASIL dimuat (0 = belum pernah). */
  waktu: number;
  data: InvMonitoringDTO | null;
  galat: string | null;
}

/** Muat ulang otomatis saat tab kembali terlihat bila data lebih tua dari ini. */
const BASI_MS = 60_000;
const PERSEN = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });

export default function MonitoringStok({ tampilAwal, lokasiAwal }: { tampilAwal?: string; lokasiAwal?: string }) {
  const tunda = useSkeletonDelay(400);
  const can = useCan();
  const bolehBarang = can("inventory.barang", "read");

  const [tampil, setTampil] = useState<Tampil>(isTampil(tampilAwal) ? tampilAwal : "pesan");
  const [lokasi, setLokasi] = useState(lokasiAwal ?? SEMUA);
  const [muat, setMuat] = useState(0);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const waktuRef = useRef(0);
  const tabRef = useRef<HTMLDivElement>(null);
  const memuat = hasil?.kunci !== muat;

  useEffect(() => {
    const ac = new AbortController();
    getInvMonitoring(ac.signal)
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
  const waktu = hasil?.waktu ?? 0;
  const siap = tunda && data !== null;
  // Gagal sebelum pernah berhasil → tak ada data untuk ditampilkan.
  const gagalTotal = tunda && hasil !== null && data === null;

  const lokasiList = useMemo(() => data?.valueByLocation ?? [], [data]);
  const lingkup = lokasi !== SEMUA && lokasiList.some((l) => l.locationId === lokasi) ? lokasi : SEMUA;
  const lokasiAktif = lingkup === SEMUA ? null : (lokasiList.find((l) => l.locationId === lingkup) ?? null);

  // Sisa hari dihitung dari waktu data dimuat (bukan `new Date()` saat render).
  const semuaED = useMemo(() => denganSisa(data?.expiry ?? [], new Date(waktu)), [data, waktu]);
  const reorder = useMemo(() => {
    const rows = data?.reorder ?? [];
    return lingkup === SEMUA ? rows : rows.filter((r) => r.locationId === lingkup);
  }, [data, lingkup]);
  const expiry = useMemo(() => (lingkup === SEMUA ? semuaED : semuaED.filter((r) => r.locationId === lingkup)), [semuaED, lingkup]);
  const lokasiNilai = useMemo<LokasiNilai[]>(() => {
    const m = new Map(lokasiList.map((l) => [l.locationId, { ...l, pesan: 0, habis: 0, ed: 0, lewat: 0 }]));
    for (const r of data?.reorder ?? []) {
      const x = m.get(r.locationId);
      if (!x) continue;
      x.pesan++;
      if (r.status === "Habis") x.habis++;
    }
    for (const r of semuaED) {
      const x = m.get(r.locationId);
      if (!x) continue;
      x.ed++;
      if (r.rentang === "lewat") x.lewat++;
    }
    return [...m.values()];
  }, [lokasiList, data, semuaED]);

  // `?tampil=` & `?lokasi=` — riwayat diganti, bukan ditambah. Lokasi baru disentuh setelah data ada
  // (sebelum itu belum bisa dinilai valid).
  const adaData = data !== null;
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tampil", tampil);
    if (adaData) {
      if (lingkup === SEMUA) url.searchParams.delete("lokasi");
      else url.searchParams.set("lokasi", lingkup);
    }
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [tampil, lingkup, adaData]);

  const tampilkan = useCallback((v: Tampil, fokus: boolean) => {
    setTampil(v);
    requestAnimationFrame(() => {
      const tab = tabRef.current?.querySelector<HTMLElement>(`[data-tab="${v}"]`);
      // container "nearest": hanya baris tab yang digulir, bukan halaman.
      tab?.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" } as ScrollIntoViewOptions);
      if (fokus) tab?.focus();
    });
  }, []);
  const gantiTab = (v: string) => {
    if (isTampil(v)) tampilkan(v, false);
  };
  // Dari tombol peringatan di panel Nilai: panel itu tersembunyi sesudahnya, jadi fokus dipindah ke tab
  // yang terpilih agar tidak jatuh ke <body>.
  const bukaPeringatan = (v: "pesan" | "ed", locationId: string) => {
    setLokasi(locationId);
    tampilkan(v, true);
  };
  const semuaLokasi = () => setLokasi(SEMUA);

  // ── Angka ubin (mengikuti lingkup) ──
  const habis = reorder.filter((r) => r.status === "Habis").length;
  const kritis = reorder.filter((r) => r.status === "Kritis").length;
  const rendah = reorder.length - habis - kritis;
  const lewat = expiry.filter((r) => r.rentang === "lewat").length;
  const nilaiED = expiry.reduce((n, r) => n + r.nilai, 0);
  const nilaiTotal = data?.kpi.nilaiTotal ?? 0;
  const nilaiLingkup = lokasiAktif ? lokasiAktif.nilai : nilaiTotal;

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Gauge className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Monitoring stok</h1>
          <p className="text-xs text-muted-foreground">Peringatan pesan ulang, kedaluwarsa (FEFO), nilai stok per lokasi, dan barang paling bergerak</p>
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
            onClick={ulang}
            aria-disabled={memuat}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> data monitoring stok</span>
          </Button>
        </div>
      </header>

      {hasil?.galat && (
        <GalatSederhana
          judul={data ? "Gagal memperbarui — menampilkan data terakhir" : "Data monitoring gagal dimuat"}
          pesan={hasil.galat}
          onUlang={ulang}
        />
      )}

      {!gagalTotal && (
        <>
          {siap && lokasiList.length > 1 && (
            <search aria-label="Lingkup lokasi" className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span aria-hidden="true" className="text-[11px] font-medium text-muted-foreground">
                Lokasi
              </span>
              <SegmenFilter
                label="Lingkup lokasi"
                opsi={[{ value: SEMUA, label: "Semua lokasi" }, ...lokasiList.map((l) => ({ value: l.locationId, label: l.locationNama }))]}
                value={lingkup}
                onChange={setLokasi}
              />
            </search>
          )}

          <Tabs value={tampil} onValueChange={gantiTab} activationMode="manual" className="gap-4">
            <div ref={tabRef} className="-mx-1">
              <TabsList
                variant="line"
                aria-label="Tampilan monitoring"
                className="flex w-full items-stretch justify-start gap-2 overflow-x-auto p-1 [scrollbar-width:thin] group-data-[orientation=horizontal]/tabs:h-auto"
              >
                <UbinTab
                  value="pesan"
                  ikon={ShoppingCart}
                  label="Perlu pesan ulang"
                  siap={siap}
                  nilai={angka(reorder.length)}
                  nada={habis > 0 ? "text-rose-800" : undefined}
                  ket={
                    reorder.length === 0
                      ? "Semua stok di atas titik pesan ulang"
                      : rincian([
                          ["Habis", habis],
                          ["Kritis", kritis],
                          ["Rendah", rendah],
                        ])
                  }
                />
                <UbinTab
                  value="ed"
                  ikon={CalendarClock}
                  label="Akan kedaluwarsa"
                  siap={siap}
                  nilai={
                    <>
                      {angka(expiry.length)} <span className="text-xs font-normal text-muted-foreground">batch</span>
                    </>
                  }
                  nada={lewat > 0 ? "text-rose-800" : undefined}
                  ket={expiry.length === 0 ? "Tidak ada batch ED ≤ 120 hari" : `${rpRingkas(nilaiED)} berisiko${lewat > 0 ? ` · ${angka(lewat)} sudah lewat` : ""}`}
                />
                <UbinTab
                  value="nilai"
                  ikon={Wallet}
                  label="Nilai & perputaran"
                  siap={siap}
                  nilai={rpRingkas(nilaiLingkup)}
                  ket={
                    lokasiAktif
                      ? `${PERSEN.format(nilaiTotal > 0 ? nilaiLingkup / nilaiTotal : 0)} dari ${rpRingkas(nilaiTotal)} semua lokasi`
                      : `${angka(lokasiList.length)} lokasi · ${angka(data?.movers.length ?? 0)} barang bergerak ${data?.moversHari ?? 30} hari`
                  }
                />
              </TabsList>
            </div>

            <TabsContent value="pesan" forceMount className="data-[state=inactive]:hidden">
              <PanelPesanUlang siap={siap} rows={reorder} lingkupNama={lokasiAktif?.locationNama ?? null} bolehBarang={bolehBarang} onSemuaLokasi={semuaLokasi} />
            </TabsContent>
            <TabsContent value="ed" forceMount className="data-[state=inactive]:hidden">
              <PanelKedaluwarsa siap={siap} rows={expiry} lingkupNama={lokasiAktif?.locationNama ?? null} bolehBarang={bolehBarang} onSemuaLokasi={semuaLokasi} />
            </TabsContent>
            <TabsContent value="nilai" forceMount className="data-[state=inactive]:hidden">
              <PanelNilai
                siap={siap}
                lokasi={lokasiNilai}
                total={nilaiTotal}
                lingkup={lingkup}
                movers={data?.movers ?? []}
                moversHari={data?.moversHari ?? 30}
                onBuka={bukaPeringatan}
              />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}

function rincian(bagian: [string, number][]): string {
  return bagian
    .filter(([, n]) => n > 0)
    .map(([l, n]) => `${l} ${angka(n)}`)
    .join(" · ");
}

/** Placeholder angka di dalam tab (<button> hanya boleh berisi phrasing content → <span>, bukan <div>). */
function Kerangka({ className }: { className: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none", className)} />;
}

function UbinTab({
  value,
  ikon: Ikon,
  label,
  siap,
  nilai,
  nada,
  ket,
}: {
  value: Tampil;
  ikon: LucideIcon;
  label: string;
  siap: boolean;
  nilai: ReactNode;
  nada?: string;
  ket: string;
}) {
  return (
    <TabsTrigger
      value={value}
      data-tab={value}
      className={cn(
        "group/ubin h-auto min-w-48 flex-1 basis-0 flex-col items-start justify-start gap-1 rounded-xl bg-white px-3.5 py-3 text-left whitespace-normal text-foreground shadow-none",
        "hover:bg-slate-50 hover:text-foreground data-[state=active]:bg-white",
        // Penanda tab terpilih = garis bawah dari BORDER pseudo-elemen (tetap tampil di forced-colors),
        // tanpa mengubah ukuran tab.
        "after:border-b-2 after:border-emerald-600 after:bg-transparent group-data-[orientation=horizontal]/tabs:after:inset-x-3.5 group-data-[orientation=horizontal]/tabs:after:bottom-0 group-data-[orientation=horizontal]/tabs:after:h-0",
      )}
    >
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground group-data-[state=active]/ubin:text-emerald-800">
        <Ikon aria-hidden="true" className="size-3.5" />
        {label}
      </span>
      {siap ? (
        <>
          <span className={cn("text-lg/7 font-semibold tabular-nums", nada)}>{nilai}</span>
          <span className="text-[11px] font-normal text-muted-foreground tabular-nums">{ket}</span>
        </>
      ) : (
        <>
          <Kerangka className="my-0.5 h-6 w-20" />
          <Kerangka className="h-3 w-36" />
        </>
      )}
    </TabsTrigger>
  );
}
