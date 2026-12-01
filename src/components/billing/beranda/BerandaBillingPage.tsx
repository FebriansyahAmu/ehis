"use client";

// Beranda Billing (/ehis-billing) — ringkasan kerja kasir & tim tagihan, semuanya DATA NYATA:
// • 5 angka ringkasan (pendapatan · tertunggak · tagihan penjamin · kunjungan hari ini · shift buka),
//   tiap ubin menuju halaman yang menjelaskan angkanya;
// • Siap dibayar — tagihan tertunggak, sisa terbesar dulu, tombol "Bayar" ke Kasir (pasien Umum);
// • Pembayaran terbaru lintas counter; Kas hari ini per metode bayar + counter yang buka;
// • Menu modul + aktivitas klaim (menunggu backend E-Klaim).
// Sumber dimuat paralel dan BERDIRI SENDIRI (Promise.allSettled): satu sumber gagal / tanpa izin
// tidak mengosongkan yang lain — kartunya menampilkan galat + "Coba lagi", bukan angka nol palsu.
// Bagian kasir hanya tampil bila berizin billing.kasir, bagian tagihan bila billing.invoice
// (hanya UX — API tetap penjaga utama). Data dimuat ulang lewat tombol "Muat ulang" atau otomatis
// saat tab kembali terlihat setelah > 1 menit.
// Komponen shadcn: Button · Card · Item · Badge · Skeleton · Empty · Alert · Separator.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Banknote, RotateCw, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCan } from "@/components/auth/Can";
import { useSkeletonDelay } from "@/components/master/shared";
import { listBillingKunjungan } from "@/lib/api/billing/projection";
import {
  getPaymentSummary,
  listRecentPayments,
  type PaymentSummaryDTO,
  type RecentPaymentDTO,
} from "@/lib/api/billing/invoice";
import { getShiftBoard, type ShiftBoardDTO } from "@/lib/api/billing/shift";
import type { TagihanRow } from "@/lib/billing/tagihanBoardMock";
import { cn } from "@/lib/ui/utils";
import { mapProjectionRow } from "../tagihan/realRows";
import { fmtJamSaja, getBillingStats, getPasienSiapBayar } from "./berandaBillingShared";
import { GalatIzin, pesanGalat } from "./berandaUi";
import RingkasanKpi from "./RingkasanKpi";
import KartuSiapBayar from "./KartuSiapBayar";
import KartuPembayaran from "./KartuPembayaran";
import KartuKas from "./KartuKas";
import KartuKlaim from "./KartuKlaim";
import MenuBilling from "./MenuBilling";

type Hasil<T> = { ok: true; data: T } | { ok: false; pesan: string };

interface DataBeranda {
  kunci: string;
  waktu: number;
  tagihan: Hasil<TagihanRow[]>;
  kas: Hasil<PaymentSummaryDTO>;
  shift: Hasil<ShiftBoardDTO>;
  terbaru: Hasil<RecentPaymentDTO[]>;
}

/** Muat ulang otomatis saat tab kembali terlihat bila data lebih tua dari ini. */
const BASI_MS = 60_000;

function hasil<T>(r: PromiseSettledResult<T>): Hasil<T> {
  return r.status === "fulfilled" ? { ok: true, data: r.value } : { ok: false, pesan: pesanGalat(r.reason) };
}

/** Tanpa izin → tidak memanggil API (hindari 403 yang pasti), langsung hasil galat. */
function bila<T>(boleh: boolean, f: () => Promise<T>): Promise<T> {
  return boleh ? f() : Promise.reject(new GalatIzin());
}

const galatDari = <T,>(h: Hasil<T> | undefined): string | null => (h && !h.ok ? h.pesan : null);

export default function BerandaBillingPage() {
  const tunda = useSkeletonDelay(400);
  const can = useCan();
  const bolehTagihan = can("billing.invoice", "read");
  const bolehKasir = can("billing.kasir", "read");
  const bolehBayar = can("billing.kasir", "create");
  const bolehEklaim = can("billing.klaim", "read");

  const [muat, setMuat] = useState(0);
  const [data, setData] = useState<DataBeranda | null>(null);
  const waktuRef = useRef(0);
  const kunci = `${muat}|${bolehTagihan ? 1 : 0}${bolehKasir ? 1 : 0}`;
  const memuat = data?.kunci !== kunci;

  useEffect(() => {
    const ac = new AbortController();
    const hariIni = new Date().toISOString().slice(0, 10); // tanggal UTC — selaras filter server
    Promise.allSettled([
      bila(bolehTagihan, () => listBillingKunjungan(ac.signal)),
      bila(bolehKasir, () => getPaymentSummary({ date: hariIni }, ac.signal)),
      bila(bolehKasir, () => getShiftBoard(ac.signal)),
      bila(bolehKasir, () => listRecentPayments({ limit: 10 }, ac.signal)),
    ]).then(([kunj, kas, shift, terbaru]) => {
      if (ac.signal.aborted) return;
      const waktu = Date.now();
      waktuRef.current = waktu;
      const h = hasil(kunj);
      setData({
        kunci,
        waktu,
        tagihan: h.ok ? { ok: true, data: h.data.map(mapProjectionRow) } : h,
        kas: hasil(kas),
        shift: hasil(shift),
        terbaru: hasil(terbaru),
      });
    });
    return () => ac.abort();
  }, [kunci, bolehTagihan, bolehKasir]);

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

  const siap = tunda && data !== null;
  const rows = data?.tagihan.ok ? data.tagihan.data : [];
  const summary = data?.kas.ok ? data.kas.data : null;
  const board = data?.shift.ok ? data.shift.data : null;
  const terbaru = data?.terbaru.ok ? data.terbaru.data : [];
  const stats = getBillingStats({ rows, summary, openShifts: board?.open ?? [] });
  const sekarang = new Date(data?.waktu ?? 0);

  const galat = {
    tagihan: galatDari(data?.tagihan),
    kas: galatDari(data?.kas),
    shift: galatDari(data?.shift),
    terbaru: galatDari(data?.terbaru),
  };

  const infoMenu: Record<string, string> = {};
  if (siap && !galat.tagihan && stats.outstanding.count > 0) infoMenu["/ehis-billing/tagihan"] = `${stats.outstanding.count} tertunggak`;
  if (siap && !galat.shift && stats.shiftAktif.count > 0) infoMenu["/ehis-billing/pembayaran"] = `${stats.shiftAktif.count} shift buka`;

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Wallet className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Beranda Billing</h1>
          <p className="text-xs text-muted-foreground">Tagihan tertunggak, pembayaran, dan kas hari ini lintas unit</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {data && (
              <>
                Diperbarui <time dateTime={new Date(data.waktu).toISOString()}>{fmtJamSaja(sekarang)}</time>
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
            Muat ulang<span className="sr-only"> data beranda billing</span>
          </Button>
          {bolehBayar && (
            <Button asChild size="xs">
              <Link href="/ehis-billing/pembayaran?tab=quick">
                <Banknote aria-hidden="true" />
                Quick bayar
              </Link>
            </Button>
          )}
        </div>
      </header>

      <RingkasanKpi
        siap={siap}
        stats={stats}
        galat={{ tagihan: galat.tagihan, kas: galat.kas, shift: galat.shift }}
        boleh={{ tagihan: bolehTagihan, kasir: bolehKasir }}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {bolehTagihan && (
            <KartuSiapBayar
              siap={siap}
              entries={getPasienSiapBayar(rows)}
              galat={galat.tagihan}
              bolehBayar={bolehBayar}
              onUlang={ulang}
            />
          )}
          {bolehKasir && (
            <KartuPembayaran siap={siap} payments={terbaru} galat={galat.terbaru} sekarang={sekarang} onUlang={ulang} />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {bolehKasir && (
            <KartuKas
              siap={siap}
              summary={summary}
              galatKas={galat.kas}
              shifts={board?.open ?? []}
              galatShift={galat.shift}
              sekarang={sekarang}
              bolehBukaShift={bolehBayar}
              onUlang={ulang}
            />
          )}
          <MenuBilling info={infoMenu} />
          <KartuKlaim entries={[]} sekarang={sekarang} bolehEklaim={bolehEklaim} />
        </div>
      </div>
    </div>
  );
}
