"use client";

// Landing Farmasi (DB-driven) — orkestrator: ringkasan · tab Worklist resep | Worklist BMHP | Antrean
// | Register N/P | PIO. Sumber: GET /farmasi/resep?aktif=1 & /farmasi/bmhp?aktif=1 (order berjalan +
// yang selesai hari ini, zona RS). Galat muat: data terakhir yang berhasil TETAP tampil. Muat ulang
// lewat tombol, sesudah aksi, tiap 60 dtk selama tab terlihat, dan saat tab kembali terlihat. Order
// resep baru diumumkan (toast + live region); order CITO baru = peringatan. Tab aktif disimpan di URL
// (?tab=) agar kembali dari ruang kerja order tetap di tab yang sama.
// Komponen shadcn: Tabs · Button · Tooltip.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BookOpen, ClipboardList, MonitorSmartphone, Pill, RotateCw, ShieldAlert, Syringe, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { useSession } from "@/contexts/SessionContext";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { listFarmasiResep, receiveFarmasiResep } from "@/lib/api/resep/resep";
import { listFarmasiBmhp, receiveFarmasiBmhp, type BmhpOrderFarmasiDTO } from "@/lib/api/bmhpOrder/bmhpOrder";
import { useHariIni } from "@/components/antrean/shared/useHariIni";
import { jumlahTahap } from "@/lib/antrean/farmasi/antreanFarmasi";
import { usePIOLogs } from "./pio/pioUi";
import { hitungRingkasan, toResepItem, type ResepItem } from "./landing/farmasiLanding";
import { RingkasanFarmasi, type TujuanRingkasan } from "./landing/RingkasanFarmasi";
import { WorklistResep, type PenandaResepSaring, type SaringTahap } from "./landing/WorklistResep";
import { WorklistBmhp } from "./landing/WorklistBmhp";
import { AntreanFarmasi } from "./antrean/AntreanFarmasi";
import { useAntreanFarmasi } from "./antrean/useAntreanFarmasi";
import { useNomorResep } from "./antrean/useNomorResep";
import { useTahanTelaah } from "./antrean/useTahanTelaah";
import RegisterNarPsiPane from "./narPsi/RegisterNarPsiPane";
import PIOPane from "./pio/PIOPane";

type View = "resep" | "bmhp" | "antrean" | "narpsi" | "pio";
const VIEWS: View[] = ["resep", "bmhp", "antrean", "narpsi", "pio"];

interface Data {
  resep: ResepItem[];
  bmhp: BmhpOrderFarmasiDTO[];
  galatBmhp: string | null;
}

const INTERVAL_MS = 60_000;
const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

async function muatData(signal: AbortSignal, sebelumnya: Data | null): Promise<Data> {
  const [resep, bmhp] = await Promise.allSettled([
    listFarmasiResep({ aktif: "1" }, signal),
    listFarmasiBmhp({ aktif: "1" }, signal),
  ]);
  if (resep.status === "rejected") throw resep.reason; // sumber utama
  return {
    resep: resep.value.map(toResepItem),
    bmhp: bmhp.status === "fulfilled" ? bmhp.value : sebelumnya?.bmhp ?? [],
    galatBmhp: bmhp.status === "rejected" ? pesanGalat(bmhp.reason) : null,
  };
}

export default function FarmasiPageView({ hariIniServer }: { hariIniServer: string }) {
  const { can } = useSession();
  const lihatAntrean = can("antrean.farmasi", "read") && can("antrean.antrean", "read");
  const bolehTerima = can("ancillary.farmasi.telaah", "update");
  const bolehKeluarkan = can("ancillary.farmasi.serah", "update");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tabUrl = params.get("tab");
  const dipilih: View = VIEWS.includes(tabUrl as View) ? (tabUrl as View) : "resep";
  const view = dipilih === "antrean" && !lihatAntrean ? "resep" : dipilih;

  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [waktu, setWaktu] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [tahap, setTahap] = useState<SaringTahap>("aktif");
  const [penanda, setPenanda] = useState<ReadonlySet<PenandaResepSaring>>(() => new Set<PenandaResepSaring>());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [umum, setUmum] = useState("");
  const pioLogs = usePIOLogs();
  const pioPending = useMemo(() => pioLogs.filter((l) => l.status === "Pending").length, [pioLogs]);

  const ctrlRef = useRef<AbortController | null>(null);
  const dataRef = useRef<Data | null>(null);
  const waktuRef = useRef(0);
  const belumLalu = useRef<Set<string> | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const antrean = useAntreanFarmasi(useHariIni(hariIniServer), lihatAntrean);
  const nomorResep = useNomorResep(antrean);
  const nomor = lihatAntrean && antrean.loket ? nomorResep : null;
  const { dialog: dialogTanpaNomor, ...tahanTelaah } = useTahanTelaah(nomorResep);

  const setView = useCallback((v: View) => {
    const sp = new URLSearchParams(params.toString());
    if (v === "resep") sp.delete("tab"); else sp.set("tab", v);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  const muat = useCallback(async () => {
    ctrlRef.current?.abort();
    const ac = new AbortController();
    ctrlRef.current = ac;
    setMemuat(true);
    try {
      const d = await muatData(ac.signal, dataRef.current);
      if (ac.signal.aborted) return;
      const belum = d.resep.filter((it) => it.tahap === "belum");
      if (belumLalu.current) {
        const baru = belum.filter((it) => !belumLalu.current!.has(it.id));
        if (baru.length > 0) {
          const cito = baru.filter((it) => it.prioritas === "CITO").length;
          const pesan = `${baru.length} order resep baru${cito ? ` · ${cito} CITO` : ""}`;
          setUmum(pesan);
          (cito ? toast.warning : toast.info)("Resep masuk", pesan);
        }
      }
      belumLalu.current = new Set(belum.map((it) => it.id));
      const t = Date.now();
      waktuRef.current = t;
      dataRef.current = d;
      setData(d);
      setWaktu(t);
      setNow(t);
      setGalat(null);
    } catch (e) {
      if (isAbort(e) || ac.signal.aborted) return;
      setGalat(pesanGalat(e)); // data terakhir dipertahankan
    } finally {
      if (!ac.signal.aborted) setMemuat(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void muat(); }, 0);
    const iv = setInterval(() => { if (document.visibilityState === "visible") void muat(); }, INTERVAL_MS);
    const jam = setInterval(() => setNow(Date.now()), 30_000);
    const onTerlihat = () => {
      if (document.visibilityState === "visible" && waktuRef.current > 0 && Date.now() - waktuRef.current > INTERVAL_MS) void muat();
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => {
      clearTimeout(t); clearInterval(iv); clearInterval(jam);
      document.removeEventListener("visibilitychange", onTerlihat);
      ctrlRef.current?.abort();
    };
  }, [muat]);

  const resep = useMemo(() => data?.resep ?? [], [data]);
  const bmhp = useMemo(() => data?.bmhp ?? [], [data]);
  const ringkasan = useMemo(() => hitungRingkasan(resep, now), [resep, now]);
  const bmhpBelum = bmhp.filter((o) => o.status === "Menunggu").length;
  const siapDipanggil = jumlahTahap(antrean.daftar, "siap");

  // ── Aksi ──
  async function terimaResep(it: ResepItem) {
    if (busyId) return;
    setBusyId(it.id);
    try {
      await receiveFarmasiResep(it.id);
      toast.success("Order diterima", `${it.namaPasien} · ${it.noOrder} masuk antrean telaah`);
      await muat();
    } catch (e) {
      toast.error("Gagal menerima order", e instanceof ApiError ? e.message : "Periksa koneksi lalu coba lagi");
      if (e instanceof ApiError && e.status === 409) void muat(); // sudah diterima petugas lain
    } finally {
      setBusyId(null);
    }
  }

  async function keluarkanBmhp(o: BmhpOrderFarmasiDTO): Promise<boolean> {
    if (busyId) return false;
    setBusyId(o.id);
    try {
      const dto = await receiveFarmasiBmhp(o.id);
      toast.success("BMHP dikeluarkan", `${dto.noOrder} · stok keluar dari ${dto.depoNama || "depo"}`);
      await muat();
      return true;
    } catch (e) {
      toast.error("Gagal mengeluarkan BMHP", e instanceof ApiError ? e.message : "Periksa koneksi lalu coba lagi");
      if (e instanceof ApiError && e.status === 409) void muat();
      return false;
    } finally {
      setBusyId(null);
    }
  }

  function bukaWorklist(tahapDipilih: SaringTahap, penandaDipilih: PenandaResepSaring[] = []) {
    setView("resep");
    setTahap(tahapDipilih);
    setPenanda(new Set(penandaDipilih));
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function pilihRingkasan(t: TujuanRingkasan) {
    if (t === "lewat") bukaWorklist("aktif", ["lewat"]);
    else bukaWorklist(t);
  }

  const tabs: { key: View; label: string; ikon: LucideIcon; n: number | null; sorot: "amber" | "rose" | null }[] = [
    {
      key: "resep", label: "Worklist resep", ikon: ClipboardList, n: ringkasan.belum + ringkasan.telaah + ringkasan.siapkan,
      sorot: ringkasan.belumCito > 0 || ringkasan.lewat > 0 ? "rose" : ringkasan.belum > 0 ? "amber" : null,
    },
    { key: "bmhp", label: "Worklist BMHP", ikon: Syringe, n: bmhpBelum, sorot: bmhpBelum > 0 ? "amber" : null },
    ...(lihatAntrean
      ? [{
          key: "antrean" as const, label: "Antrean", ikon: Users,
          n: antrean.loket && jumlahTahap(antrean.daftar, "berjalan"),
          sorot: siapDipanggil > 0 ? ("amber" as const) : null,
        }]
      : []),
    { key: "narpsi", label: "Register N/P", ikon: ShieldAlert, n: null, sorot: null },
    { key: "pio", label: "Informasi obat", ikon: BookOpen, n: pioPending || null, sorot: pioPending > 0 ? "amber" : null },
  ];
  const siap = data !== null;
  const gagalTotal = !memuat && !siap && galat !== null;
  const aksi = { bolehTerima, busyId, onTerima: (it: ResepItem) => void terimaResep(it), ...tahanTelaah };

  return (
    <TooltipProvider delayDuration={300}>
      <div data-accent="emerald" className="@container flex flex-col gap-4 p-4 text-foreground sm:p-5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <Pill className="size-4" />
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <h1 className="text-sm font-semibold">Farmasi</h1>
            <p className="text-xs text-muted-foreground">Telaah, dispensasi, dan serah terima obat dari IGD, rawat inap, dan rawat jalan</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {waktu > 0 && (
                <>Diperbarui <time dateTime={new Date(waktu).toISOString()}>{new Date(waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</time></>
              )}
            </span>
            {can("antrean.anjunganfarmasi", "read") && (
              <Button asChild variant="secondary" size="xs" className="bg-white shadow-xs">
                <Link href="/ehis-antrian/apm/farmasi" target="_blank" rel="noopener">
                  <MonitorSmartphone aria-hidden="true" />
                  Anjungan<span className="sr-only"> farmasi (tab baru)</span>
                </Link>
              </Button>
            )}
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                if (memuat) return;
                void muat();
                void antrean.muat("penuh");
              }}
              aria-disabled={memuat}
              className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
              Muat ulang<span className="sr-only"> data Farmasi</span>
            </Button>
          </div>
        </header>

        <p role="status" aria-live="polite" className="sr-only">{umum}</p>

        {galat && (
          <GalatSederhana
            judul={siap ? "Gagal memperbarui — menampilkan data terakhir" : "Worklist Farmasi gagal dimuat"}
            pesan={galat}
            onUlang={() => void muat()}
          />
        )}

        {!gagalTotal && (
          <>
            <RingkasanFarmasi siap={siap} r={ringkasan} onPilih={pilihRingkasan} />

            <Tabs ref={tabsRef} value={view} onValueChange={(v) => setView(v as View)} className="scroll-mt-4 gap-3">
              {/* Tab bergulir (tidak membungkus baris); garis bawah tab aktif di bottom-0 agar tak terpotong. */}
              <TabsList variant="line" aria-label="Bagian Farmasi" className="h-9 w-full justify-start overflow-x-auto border-b border-slate-200 p-0">
                {tabs.map(({ key, label, ikon: Ikon, n, sorot }) => (
                  <TabsTrigger key={key} value={key} className="flex-none px-2.5 text-xs data-[state=active]:text-emerald-800 after:bg-emerald-700 group-data-[orientation=horizontal]/tabs:after:bottom-0">
                    <Ikon aria-hidden="true" className="size-3.5" />
                    {label}
                    {n !== null && (siap || key === "antrean") && (
                      <span
                        className={cn(
                          "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums",
                          sorot === "rose" ? "bg-rose-100 text-rose-800" : sorot === "amber" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {n}
                      </span>
                    )}
                    {sorot && view !== key && (
                      <span aria-hidden="true" className="relative -ml-0.5 flex size-1.5 self-start">
                        <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden", sorot === "rose" ? "bg-rose-400" : "bg-amber-400")} />
                        <span className={cn("relative inline-flex size-1.5 rounded-full", sorot === "rose" ? "bg-rose-600" : "bg-amber-500")} />
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value="resep">
                <WorklistResep
                  items={resep}
                  tahap={tahap}
                  onTahap={setTahap}
                  penanda={penanda}
                  onPenanda={setPenanda}
                  now={now}
                  memuat={memuat}
                  aksi={aksi}
                  nomor={nomor}
                />
              </TabsContent>
              <TabsContent value="bmhp" className="flex flex-col gap-3">
                {data?.galatBmhp && <GalatSederhana judul="Worklist BMHP gagal diperbarui" pesan={data.galatBmhp} onUlang={() => void muat()} />}
                <WorklistBmhp items={bmhp} memuat={memuat} now={now} bolehKeluarkan={bolehKeluarkan} busyId={busyId} onKeluarkan={keluarkanBmhp} />
              </TabsContent>
              <TabsContent value="antrean">
                <AntreanFarmasi
                  data={antrean}
                  resep={resep}
                  aksiResep={aksi}
                  sekarang={now}
                  onTanpaNomor={() => bukaWorklist("aktif", ["tanpaNomor"])}
                />
              </TabsContent>
              <TabsContent value="narpsi">
                <RegisterNarPsiPane />
              </TabsContent>
              <TabsContent value="pio">
                <PIOPane />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
      {dialogTanpaNomor}
      {nomorResep.struk}
    </TooltipProvider>
  );
}
