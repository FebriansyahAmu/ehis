"use client";

// Landing Rawat Inap (DB-driven) — orkestrator: ringkasan sorotan · panel tempat tidur per kelas
// (+ peta tempat tidur layar penuh) · order masuk (Terima/Batalkan) · census pasien.
// Sumber: GET /kunjungan?unit=RawatInap (aktif + selesai terkini) · tree ruangan · alokasi bed
// aktif. Galat muat: data terakhir yang berhasil TETAP tampil + "Coba lagi".
// Muat ulang lewat tombol, sesudah aksi, atau otomatis saat tab kembali terlihat > 1 menit.
// Komponen shadcn: Button · Skeleton · Alert (GalatSederhana).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BedDouble, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import { cn } from "@/lib/ui/utils";
import { useCan } from "@/components/auth/Can";
import { TombolDarurat } from "@/components/shared/akses/TombolDarurat";
import { usePembatalan } from "@/components/shared/kunjungan/usePembatalan";
import { MAKS_KUNJUNGAN, muatWorklistUnit, transitionKunjungan, type KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { getTree } from "@/lib/api/ruangan";
import { listActiveBedAllocations } from "@/lib/api/bedAllocation";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import type { RawatInapPatient } from "@/lib/data";
import { usePetaBed } from "@/components/shared/bed/usePetaBed";
import { hitungBed } from "@/lib/ruangan/okupansi";
import RIBoard, { dirawatDiBangsal, type CensusStatus } from "./RIBoard";
import { RIBedInfoPanel } from "./RIBedInfoPanel";
import { RIBedMapModal } from "./RIBedMapModal";
import { OrderIntensif } from "./OrderIntensif";
import { PindahanIntensif } from "./pindahan/PindahanIntensif";
import { RIOrderInbox } from "./RIOrderInbox";
import { RingkasanRI } from "./RingkasanRI";
import { KonsultasiUntukAnda } from "@/components/konsultasi/KonsultasiUntukAnda";
import { buildLookups, toOrder, toPatient, type RIOrder } from "./riLandingAdapter";
import { type BedItem, buildBedItems, riRoomsFromTree, isToday } from "./riLandingShared";

interface Data {
  kunjungan: KunjunganListItemDTO[];
  patients: RawatInapPatient[]; // census: aktif + selesai terkini (bisa disaring)
  terpotong: boolean;
  orders: RIOrder[];
  bedItems: BedItem[];
  jumlahBangsal: number;
  masukHariIni: number;
}

const BASI_MS = 60_000;
const ID_ORDER = "order-masuk-ri";
const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

async function muatData(signal?: AbortSignal): Promise<Data> {
  const [worklist, tree, allocs] = await Promise.all([
    muatWorklistUnit("RawatInap", signal),
    getTree(signal),
    listActiveBedAllocations(undefined, signal),
  ]);
  const rooms = riRoomsFromTree(tree);
  const bangsal = rooms.filter((r) => !ruangIntensif(r.locationType));
  const L = buildLookups(rooms, allocs);
  // Order masuk = belum diterima bangsal (Registered). Census aktif = sudah diterima (InService/Queued).
  const orders = worklist.aktif.filter((k) => k.status === "Registered").map((k) => toOrder(k, L));
  const aktif = worklist.aktif.filter((k) => k.status !== "Registered").map((k) => toPatient(k, L));
  const selesai = worklist.selesai.map((k) => toPatient(k, L));
  return {
    kunjungan: worklist.aktif,
    terpotong: worklist.terpotong,
    patients: [...aktif, ...selesai],
    orders,
    bedItems: buildBedItems(bangsal, new Map(allocs.map((a) => [a.bedId, a]))),
    jumlahBangsal: bangsal.length,
    masukHariIni: [...worklist.aktif, ...worklist.selesai].filter((k) => k.status !== "Registered" && k.areaRawat !== "Intensif" && isToday(k.waktuKunjungan)).length,
  };
}

export function RawatInapPageView() {
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [waktu, setWaktu] = useState(0);
  const [menerima, setMenerima] = useState<string | null>(null);
  const [status, setStatus] = useState<CensusStatus>("Aktif");
  const { peta, bukaPeta, onOpenChange } = usePetaBed();
  const waktuRef = useRef(0);
  const ctrlRef = useRef<AbortController | null>(null);
  const censusRef = useRef<HTMLElement>(null);

  const muat = useCallback(async () => {
    ctrlRef.current?.abort();
    const ac = new AbortController();
    ctrlRef.current = ac;
    setMemuat(true);
    try {
      const d = await muatData(ac.signal);
      if (ac.signal.aborted) return;
      const t = Date.now();
      waktuRef.current = t;
      setData(d);
      setWaktu(t);
      setGalat(null);
    } catch (e) {
      if (isAbort(e) || ac.signal.aborted) return;
      setGalat(pesanGalat(e)); // data terakhir dipertahankan
    } finally {
      if (!ac.signal.aborted) setMemuat(false);
    }
  }, []);

  useEffect(() => {
    // Muat awal dijadwalkan sesudah commit (bukan setState sinkron di badan efek).
    const t = setTimeout(() => { void muat(); }, 0);
    const onTerlihat = () => {
      if (document.visibilityState === "visible" && waktuRef.current > 0 && Date.now() - waktuRef.current > BASI_MS) void muat();
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onTerlihat);
      ctrlRef.current?.abort();
    };
  }, [muat]);

  async function handleTerima(o: RIOrder) {
    if (menerima) return;
    setMenerima(o.id);
    try {
      await transitionKunjungan(o.id, "receive", o.version);
      toast.success("Order diterima", `${o.name} mulai dirawat${o.bedKode ? ` di bed ${o.bedKode}` : ""}`);
      await muat();
    } catch (e) {
      toast.error("Gagal menerima order", e instanceof ApiError ? e.message : undefined);
    } finally {
      setMenerima(null);
    }
  }

  const bolehIntensif = useCan()("clinical.intensif", "read");
  const pembatalan = usePembatalan(data?.kunjungan ?? [], () => void muat());

  function saringCensus(s: CensusStatus) {
    setStatus(s);
    censusRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function lihatOrder() {
    const el = document.getElementById(ID_ORDER);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.focus({ preventScroll: true }); }
  }

  const beds = useMemo(() => (data ? hitungBed(data.bedItems) : null), [data]);
  const pasienRi = useMemo(() => new Set(data?.patients.map((p) => p.id) ?? []), [data]);
  const pulangHariIni = data?.patients.filter((p) => p.status === "Pulang Hari Ini").length ?? 0;
  const siap = data !== null;
  const dirawat = data?.patients.filter(dirawatDiBangsal).length ?? 0;
  const diIntensif = data?.patients.filter((p) => p.diIntensif).length ?? 0;
  const selesaiTerkini = (data?.patients.length ?? 0) - dirawat - diIntensif;
  const orderIntensif = bolehIntensif ? (data?.orders.filter((o) => ruangIntensif(o.kelas)) ?? []) : [];
  const orderBangsal = data?.orders.filter((o) => !orderIntensif.includes(o)) ?? [];
  const gagalTotal = !memuat && data === null && galat !== null;

  return (
    <div data-accent="emerald" className="@container flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <BedDouble className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Rawat Inap</h1>
          <p className="text-xs text-muted-foreground">Okupansi tempat tidur, order masuk dari admisi, dan pasien yang sedang dirawat</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TombolDarurat />
          <span role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {waktu > 0 && (
              <>Diperbarui <time dateTime={new Date(waktu).toISOString()}>{new Date(waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</time></>
            )}
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => { if (!memuat) void muat(); }}
            aria-disabled={memuat}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> data rawat inap</span>
          </Button>
        </div>
      </header>

      {galat && (
        <GalatSederhana
          judul={data ? "Gagal memperbarui — menampilkan data terakhir" : "Data rawat inap gagal dimuat"}
          pesan={galat}
          onUlang={() => void muat()}
        />
      )}

      {!gagalTotal && (
        <>
          <RingkasanRI
            siap={siap}
            beds={beds}
            dirawat={dirawat}
            masukHariIni={data?.masukHariIni ?? 0}
            order={orderBangsal.length}
            pulangHariIni={pulangHariIni}
            aksi={{ bukaPeta: () => bukaPeta(), bukaPetaTersedia: () => bukaPeta({ status: "available" }), saringCensus, lihatOrder }}
          />

          {siap ? (
            <RIBedInfoPanel items={data.bedItems} jumlahBangsal={data.jumlahBangsal} onBukaPeta={(kelompok) => bukaPeta({ kelompok })} />
          ) : (
            <Skeleton className="h-44 rounded-xl bg-white" />
          )}

          <OrderIntensif jumlah={orderIntensif.length} />
          <PindahanIntensif onBerubah={muat} />
          <KonsultasiUntukAnda />
          {orderBangsal.length > 0 && (
            <RIOrderInbox id={ID_ORDER} orders={orderBangsal} onTerima={handleTerima} onBatalkan={pembatalan.batalkan} menerima={menerima} />
          )}

          <section ref={censusRef} aria-labelledby="census-ri" className="@container scroll-mt-4">
            <div className="mb-2.5 flex items-baseline gap-2">
              <h2 id="census-ri" className="text-sm font-semibold text-slate-900">Pasien rawat inap</h2>
              {siap && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {dirawat} dirawat{diIntensif > 0 && <> · {diIntensif} di ruangan intensif</>}{selesaiTerkini > 0 && <> · {selesaiTerkini} selesai terkini</>}
                </p>
              )}
            </div>
            {data?.terpotong && (
              <p className="mb-2 text-[11px] text-amber-800">Hanya {MAKS_KUNJUNGAN} kunjungan terbaru yang dimuat. Sebagian pasien mungkin belum terlihat.</p>
            )}
            {siap ? (
              <RIBoard patients={data.patients} status={status} onStatus={setStatus} />
            ) : (
              <div className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
                {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-40 rounded-xl bg-white" />)}
              </div>
            )}
          </section>
        </>
      )}

      {siap && (
        <RIBedMapModal
          items={data.bedItems}
          peta={peta}
          onOpenChange={onOpenChange}
          pasienRi={pasienRi}
        />
      )}
      {pembatalan.dialog}
    </div>
  );
}
