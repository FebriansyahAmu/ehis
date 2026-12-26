"use client";

// Potongan bersama form Penerimaan, Transfer & Distribusi: pemuat daftar lokasi + katalog per lokasi (data
// terakhir lokasi yang sama dipertahankan saat galat), penjaga keluar (beforeunload selama ada
// isian belum disimpan), kepala halaman dengan tombol Kembali yang bertanya dulu bila ada isian,
// dan bilah aksi lengket di bawah.
// Komponen shadcn: Button · Dialog (KonfirmasiDialog).

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LogOut, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { listInvLocations, listInvStock, type InvLocationDTO, type InvStockRowDTO } from "@/lib/api/inventory/stock";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";

// ── Data ─────────────────────────────────────────────────

type Muat<T> = { kunci: string; data: T | null; galat: string | null };

export function useDaftarLokasi({ denganRuangan = false }: { denganRuangan?: boolean } = {}) {
  const [coba, setCoba] = useState(0);
  const [hasil, setHasil] = useState<Muat<InvLocationDTO[]> | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    const kunci = String(coba);
    listInvLocations(ac.signal)
      .then((data) => {
        if (!ac.signal.aborted) setHasil({ kunci, data, galat: null });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setHasil((p) => ({ kunci, data: p?.data ?? null, galat: pesanGalat(e) }));
      });
    return () => ac.abort();
  }, [coba]);
  const lokasi = useMemo(() => hasil?.data?.filter((l) => denganRuangan || l.tipe !== "Unit") ?? null, [hasil, denganRuangan]);
  return { lokasi, galat: hasil?.data ? null : (hasil?.galat ?? null), ulang: () => setCoba((n) => n + 1) };
}

/** Katalog (saldo + snapshot master) lokasi terpilih; "" = belum dipilih. */
export function useKatalog(lokasiId: string) {
  const [coba, setCoba] = useState(0);
  const [hasil, setHasil] = useState<Muat<InvStockRowDTO[]> & { lokasi: string } | null>(null);
  const kunci = `${lokasiId}|${coba}`;
  useEffect(() => {
    if (!lokasiId) return;
    const ac = new AbortController();
    listInvStock(lokasiId, ac.signal)
      .then((data) => {
        if (!ac.signal.aborted) setHasil({ kunci, lokasi: lokasiId, data, galat: null });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setHasil((p) => ({ kunci, lokasi: lokasiId, data: p && p.lokasi === lokasiId ? p.data : null, galat: pesanGalat(e) }));
      });
    return () => ac.abort();
  }, [lokasiId, kunci]);
  const milikLokasi = hasil && hasil.lokasi === lokasiId ? hasil : null;
  return {
    rows: milikLokasi?.data ?? null,
    galat: milikLokasi && !milikLokasi.data ? milikLokasi.galat : null,
    ulang: () => setCoba((n) => n + 1),
  };
}

// ── Penjaga keluar ───────────────────────────────────────

export function useTahanKeluar(aktif: boolean) {
  useEffect(() => {
    if (!aktif) return;
    const tahan = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [aktif]);
}

// ── Kepala halaman form ──────────────────────────────────

export function KepalaForm({
  judulId,
  ikon: Ikon,
  judul,
  deskripsi,
  hrefKembali,
  labelKembali = "Pengiriman",
  kotor,
}: {
  judulId: string;
  ikon: LucideIcon;
  judul: string;
  deskripsi: string;
  hrefKembali: string;
  /** Nama halaman daftar yang dituju tombol Kembali. */
  labelKembali?: string;
  kotor: boolean;
}) {
  const router = useRouter();
  const [tanya, setTanya] = useState(false);
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {kotor ? (
        <Button type="button" variant="ghost" size="xs" onClick={() => setTanya(true)}>
          <ArrowLeft aria-hidden="true" />
          {labelKembali}
        </Button>
      ) : (
        <Button asChild variant="ghost" size="xs">
          <Link href={hrefKembali}>
            <ArrowLeft aria-hidden="true" />
            {labelKembali}
          </Link>
        </Button>
      )}
      <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
        <Ikon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 basis-60">
        <h1 id={judulId} className="text-sm font-semibold">
          {judul}
        </h1>
        <p className="text-xs text-muted-foreground">{deskripsi}</p>
      </div>
      <KonfirmasiDialog
        open={tanya}
        onBatal={() => setTanya(false)}
        nada="amber"
        ikon={LogOut}
        judul="Tinggalkan form ini?"
        utama={{ label: "Tinggalkan", ikon: LogOut, onClick: () => router.push(hrefKembali) }}
        labelBatal="Lanjut mengisi"
      >
        <p className="text-xs/relaxed text-muted-foreground">Isian yang belum disimpan sebagai draf akan hilang.</p>
      </KonfirmasiDialog>
    </header>
  );
}

/** Bilah aksi lengket di bawah area konten (mengimbangi padding halaman). */
export function BilahAksi({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 -mb-4 flex flex-wrap items-center gap-2 bg-white/95 px-4 py-2.5 shadow-[0_-1px_0_var(--color-slate-200)] backdrop-blur sm:-mx-5 sm:-mb-5 sm:px-5">
      {children}
    </div>
  );
}

/**
 * Fokus ke elemen (dicari setelah render berikutnya) dan gulir ke tengah layar — agar tidak
 * tertutup bilah aksi lengket. Gulir halus hanya bila pengguna tidak meminta gerak dikurangi.
 */
export function fokusKe(cari: () => HTMLElement | null | undefined) {
  requestAnimationFrame(() => {
    const el = cari();
    if (!el) return;
    el.focus({ preventScroll: true });
    const kurangiGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: kurangiGerak ? "auto" : "smooth" });
  });
}

/** Radio pertama yang bisa dipilih di dalam fieldset ber-id. */
export const radioPertama = (fieldsetId: string) =>
  document.getElementById(fieldsetId)?.querySelector<HTMLElement>('[role="radio"]:not([disabled])');
