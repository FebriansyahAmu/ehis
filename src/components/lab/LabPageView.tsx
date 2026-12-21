"use client";

// Landing Laboratorium (DB-driven) — orkestrator: ringkasan · peringatan nilai kritis · tab Worklist |
// QC & manajemen. Sumber: GET /lab/orders?aktif=1 (order berjalan + yang berakhir hari ini, zona RS)
// dengan ringkasan hasil terbaru (waktu rilis, nilai kritis). Galat muat: data terakhir yang berhasil
// TETAP tampil. Muat ulang lewat tombol, sesudah aksi, tiap 60 dtk selama tab terlihat, dan saat tab
// kembali terlihat. Order baru diumumkan (toast + live region); order CITO baru = peringatan. Tab aktif
// disimpan di URL (?tab=) agar kembali dari ruang kerja order tetap di tab yang sama.
// Komponen shadcn: Tabs · Button · Alert · Tooltip.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ClipboardList, FlaskConical, RotateCw, Settings2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { useSession } from "@/contexts/SessionContext";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { listLabWorklist, receiveLabOrder } from "@/lib/api/lab/labOrder";
import { hitungRingkasan, toLabItem, type LabItem } from "./landing/labLanding";
import { RingkasanLab, type TujuanRingkasan } from "./landing/RingkasanLab";
import { WorklistLab, type PenandaLabSaring, type SaringTahap } from "./landing/WorklistLab";
import LabManajemenTabs from "./LabManajemenTabs";

type View = "worklist" | "manajemen";

const INTERVAL_MS = 60_000;
const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

export default function LabPageView() {
  const { can } = useSession();
  const bolehTerima = can("ancillary.lab.worklist", "update");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view: View = params.get("tab") === "manajemen" ? "manajemen" : "worklist";

  const [items, setItems] = useState<LabItem[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [waktu, setWaktu] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [tahap, setTahap] = useState<SaringTahap>("aktif");
  const [penanda, setPenanda] = useState<ReadonlySet<PenandaLabSaring>>(() => new Set<PenandaLabSaring>());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [umum, setUmum] = useState("");

  const ctrlRef = useRef<AbortController | null>(null);
  const waktuRef = useRef(0);
  const belumLalu = useRef<Set<string> | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  const setView = useCallback((v: View) => {
    const sp = new URLSearchParams(params.toString());
    if (v === "worklist") { sp.delete("tab"); sp.delete("sub"); } else sp.set("tab", v);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  const muat = useCallback(async () => {
    ctrlRef.current?.abort();
    const ac = new AbortController();
    ctrlRef.current = ac;
    setMemuat(true);
    try {
      const rows = await listLabWorklist({ aktif: "1" }, ac.signal);
      if (ac.signal.aborted) return;
      const d = rows.map(toLabItem);
      const belum = d.filter((it) => it.tahap === "belum");
      if (belumLalu.current) {
        const baru = belum.filter((it) => !belumLalu.current!.has(it.id));
        if (baru.length > 0) {
          const cito = baru.filter((it) => it.prioritas === "CITO").length;
          const pesan = `${baru.length} order lab baru${cito ? ` · ${cito} CITO` : ""}`;
          setUmum(pesan);
          (cito ? toast.warning : toast.info)("Order lab masuk", pesan);
        }
      }
      belumLalu.current = new Set(belum.map((it) => it.id));
      const t = Date.now();
      waktuRef.current = t;
      setItems(d);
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

  const daftar = useMemo(() => items ?? [], [items]);
  const ringkasan = useMemo(() => hitungRingkasan(daftar, now), [daftar, now]);

  async function terima(it: LabItem) {
    if (busyId) return;
    setBusyId(it.id);
    try {
      await receiveLabOrder(it.id);
      toast.success("Order diterima", `${it.namaPasien} · ${it.items.length} pemeriksaan siap entry hasil`);
      await muat();
    } catch (e) {
      toast.error("Gagal menerima order", e instanceof ApiError ? e.message : "Periksa koneksi lalu coba lagi");
      if (e instanceof ApiError && e.status === 409) void muat(); // sudah diterima petugas lain
    } finally {
      setBusyId(null);
    }
  }

  function keWorklist() {
    setView("worklist");
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function pilihRingkasan(t: TujuanRingkasan) {
    if (t === "lewat") { setTahap("aktif"); setPenanda(new Set<PenandaLabSaring>(["lewat"])); }
    else { setTahap(t); setPenanda(new Set<PenandaLabSaring>()); }
    keWorklist();
  }

  function tampilkanKritis() {
    setTahap("semua");
    setPenanda(new Set<PenandaLabSaring>(["kritis"]));
    keWorklist();
  }

  const nBerjalan = ringkasan.belum + ringkasan.hasil + ringkasan.validasi;
  const tabs: { key: View; label: string; ikon: LucideIcon; n: number | null; sorot: "amber" | "rose" | null }[] = [
    {
      key: "worklist", label: "Worklist order", ikon: ClipboardList, n: nBerjalan,
      sorot: ringkasan.belumCito > 0 || ringkasan.lewat > 0 || ringkasan.kritisBelum > 0 ? "rose" : ringkasan.belum > 0 ? "amber" : null,
    },
    { key: "manajemen", label: "QC & manajemen", ikon: Settings2, n: null, sorot: null },
  ];
  const siap = items !== null;
  const gagalTotal = !memuat && !siap && galat !== null;
  const aksi = { bolehTerima, busyId, onTerima: (it: LabItem) => void terima(it) };

  return (
    <TooltipProvider delayDuration={300}>
      <div data-accent="sky" className="@container flex flex-col gap-4 p-4 text-foreground sm:p-5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <FlaskConical className="size-4" />
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <h1 className="text-sm font-semibold">Laboratorium</h1>
            <p className="text-xs text-muted-foreground">Penerimaan order, entry hasil, dan validasi pemeriksaan dari IGD, rawat inap, dan rawat jalan</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-muted-foreground tabular-nums">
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
              Muat ulang<span className="sr-only"> data Laboratorium</span>
            </Button>
          </div>
        </header>

        <p role="status" aria-live="polite" className="sr-only">{umum}</p>

        {galat && (
          <GalatSederhana
            judul={siap ? "Gagal memperbarui — menampilkan data terakhir" : "Worklist Laboratorium gagal dimuat"}
            pesan={galat}
            onUlang={() => void muat()}
          />
        )}

        {!gagalTotal && (
          <>
            <RingkasanLab siap={siap} r={ringkasan} onPilih={pilihRingkasan} />

            {ringkasan.kritisBelum > 0 && (
              <Alert className="flex flex-wrap items-center gap-x-3 gap-y-2 border-rose-200 bg-rose-50 py-2.5 text-rose-900 [&>svg]:text-rose-600">
                <AlertTriangle aria-hidden="true" />
                <div className="min-w-0 flex-1 basis-64">
                  <AlertTitle className="line-clamp-none text-xs font-semibold">
                    <span className="tabular-nums">{ringkasan.kritisBelum}</span> order dengan nilai kritis belum dilaporkan ke dokter pengirim
                  </AlertTitle>
                  <AlertDescription className="text-[11px] text-rose-800">
                    Laporkan segera, lalu catat siapa yang menerima dan caranya saat entry hasil.
                  </AlertDescription>
                </div>
                <Button size="xs" variant="outline" onClick={tampilkanKritis} className="border-rose-300 bg-white text-rose-800 hover:bg-rose-100">
                  Tampilkan order
                </Button>
              </Alert>
            )}

            <Tabs ref={tabsRef} value={view} onValueChange={(v) => setView(v as View)} activationMode="manual" className="scroll-mt-4 gap-3">
              <TabsList variant="line" aria-label="Bagian Laboratorium" className="h-9 w-full justify-start overflow-x-auto border-b border-slate-200 p-0">
                {tabs.map(({ key, label, ikon: Ikon, n, sorot }) => (
                  <TabsTrigger key={key} value={key} className="flex-none px-2.5 text-xs data-[state=active]:text-sky-800 after:bg-sky-700 group-data-[orientation=horizontal]/tabs:after:bottom-0">
                    <Ikon aria-hidden="true" className="size-3.5" />
                    {label}
                    {n !== null && siap && (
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

              <TabsContent value="worklist">
                <WorklistLab
                  items={daftar}
                  tahap={tahap}
                  onTahap={setTahap}
                  penanda={penanda}
                  onPenanda={setPenanda}
                  now={now}
                  memuat={memuat}
                  aksi={aksi}
                />
              </TabsContent>
              <TabsContent value="manajemen">
                <LabManajemenTabs />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </TooltipProvider>
  );
}
