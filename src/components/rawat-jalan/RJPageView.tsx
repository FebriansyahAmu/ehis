"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, Inbox, MessageSquare, RotateCw, Stethoscope, Users, type LucideIcon } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { useBelumSelesai } from "@/components/shared/kunjungan/useBelumSelesai";
import { usePembatalan } from "@/components/shared/kunjungan/usePembatalan";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { useSession } from "@/contexts/SessionContext";
import { useTabUrl } from "@/hooks/useParamUrl";
import { bolehTransisi } from "@/lib/kunjungan/izinTransisi";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { listKunjungan, transitionKunjungan, type KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { listKonsultasiWorklist, type KonsultasiWorklistDTO } from "@/lib/api/konsultasi/konsultasi";
import { listRuanganSaya } from "@/lib/api/penugasanRuangan";
import { listDpjpTersedia } from "@/lib/api/master/dpjpTersedia";
import { localYmd } from "@/lib/time/localTime";
import type { RJPoli } from "@/lib/data";
import { rjPoliStrict } from "./rjLiveApi";
import { diOrderMasuk, fmtYmd, hitungRingkasan, tambalKunjungan, toItem, type RJItem } from "./landing/rjLanding";
import { RingkasanRJ, type TujuanRingkasan } from "./landing/RingkasanRJ";
import { WorklistRJ, type StatusSaring } from "./landing/WorklistRJ";
import { BelumSelesaiRJ } from "./landing/BelumSelesaiRJ";
import { KonsultasiMasuk } from "./landing/KonsultasiMasuk";
import { PeriodeRJ, type Periode } from "./landing/PeriodeRJ";
import type { AksiBusy, AksiRJ } from "./landing/KartuPasienRJ";
import type { PoliPilihan } from "./landing/PoliStrip";

const VIEW = ["worklist", "order", "belum-selesai", "konsultasi"] as const;
type View = (typeof VIEW)[number];

interface TabRJ {
  key: View;
  label: string;
  ikon: LucideIcon;
  n: number | null;
  nada: "amber" | "sky" | null;
  baru?: boolean;
  ket?: string;
}

interface Data {
  kunjungan: KunjunganListItemDTO[];
  /** Daftar aktif terpotong batas server (ada halaman berikutnya). */
  terpotong: boolean;
  konsultasi: KonsultasiWorklistDTO[] | null;
  galatKonsul: string | null;
}

const BATAS = 50;
const INTERVAL_MS = 60_000;
const NADA_TAB = {
  amber: { lencana: "bg-amber-100 text-amber-800", denyut: "bg-amber-400", titik: "bg-amber-500" },
  sky: { lencana: "bg-sky-100 text-sky-800", denyut: "bg-sky-400", titik: "bg-sky-500" },
} as const;
const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

async function muatData(p: Periode, signal: AbortSignal): Promise<Data> {
  const rentang = { dari: p.dari || undefined, sampai: p.sampai || undefined };
  const periodeAktif = !!(p.dari || p.sampai);
  const [aktif, selesai, konsul] = await Promise.allSettled([
    listKunjungan({ unit: "RawatJalan", limit: BATAS, ...(periodeAktif ? rentang : { hari: "ini" }) }, signal),
    listKunjungan({ unit: "RawatJalan", status: "Completed", limit: periodeAktif ? BATAS : 30, ...rentang }, signal),
    listKonsultasiWorklist("aktif", signal),
  ]);
  if (aktif.status === "rejected") throw aktif.reason; // sumber utama — tanpa ini halaman tak bermakna
  const sudah = new Set(aktif.value.items.map((k) => k.id));
  const tambahan = selesai.status === "fulfilled" ? selesai.value.items.filter((k) => !sudah.has(k.id)) : [];
  return {
    kunjungan: [...aktif.value.items, ...tambahan],
    terpotong: aktif.value.cursor !== null,
    konsultasi: konsul.status === "fulfilled" ? konsul.value : null,
    galatKonsul: konsul.status === "rejected" ? pesanGalat(konsul.reason) : null,
  };
}

export default function RJPageView() {
  const { session } = useSession();
  const can = useCan();
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [waktu, setWaktu] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [dokterNama, setDokterNama] = useState<Record<string, string>>({});
  const [milik, setMilik] = useState<ReadonlySet<RJPoli> | null>(null);
  const { data: tertinggal, galat: galatTertinggal, memuat: memuatTertinggal, muat: muatTertinggal } = useBelumSelesai();

  const [view, setView] = useTabUrl(VIEW);
  const [statusOrder, setStatusOrder] = useState<StatusSaring>("Semua");
  const [statusWorklist, setStatusWorklist] = useState<StatusSaring>("Dilayani");
  const [poliPilih, setPoliPilih] = useState<PoliPilihan | null>(null); // null = bawaan (poli saya bila ada)
  const [periode, setPeriode] = useState<Periode>({ dari: "", sampai: "" });
  const [rentangTerbuka, setRentangTerbuka] = useState(false);
  const [busy, setBusy] = useState<AksiBusy>(null);
  const [umum, setUmum] = useState(""); // pengumuman live region

  const ctrlRef = useRef<AbortController | null>(null);
  const waktuRef = useRef(0);
  const lalu = useRef<{ order: number; konsul: number } | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const periodeAktif = periode.dari !== "" || periode.sampai !== "";

  const muat = useCallback(async (p: Periode) => {
    ctrlRef.current?.abort();
    const ac = new AbortController();
    ctrlRef.current = ac;
    setMemuat(true);
    try {
      const d = await muatData(p, ac.signal);
      if (ac.signal.aborted) return;
      // Umumkan order/konsultasi BARU (bandingkan dengan muatan sebelumnya, tampilan langsung saja).
      const order = d.kunjungan.filter((k) => k.status === "Registered" || k.status === "Queued").length;
      const konsul = d.konsultasi?.filter((k) => k.status === "Terkirim").length ?? 0;
      const live = !p.dari && !p.sampai;
      if (live && lalu.current) {
        const pesan = [
          order > lalu.current.order && `${order - lalu.current.order} order baru masuk`,
          konsul > lalu.current.konsul && `${konsul - lalu.current.konsul} konsultasi baru`,
        ].filter(Boolean).join(" · ");
        if (pesan) { setUmum(pesan); toast.info("Antrean rawat jalan", pesan); }
      }
      lalu.current = live ? { order, konsul } : null;
      const t = Date.now();
      waktuRef.current = t;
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

  // Muat saat periode berubah (dijadwalkan sesudah commit, bukan setState sinkron di badan efek).
  useEffect(() => {
    const t = setTimeout(() => { void muat(periode); }, 0);
    return () => clearTimeout(t);
  }, [muat, periode]);

  // Pembaruan berkala (antrean aktif saja) + saat tab kembali terlihat; jam tunggu tiap 30 dtk.
  useEffect(() => {
    const segarkan = () => { if (!periodeAktif && document.visibilityState === "visible") void muat(periode); };
    const iv = setInterval(segarkan, INTERVAL_MS);
    const jam = setInterval(() => setNow(Date.now()), 30_000);
    const onTerlihat = () => {
      if (document.visibilityState === "visible" && waktuRef.current > 0 && Date.now() - waktuRef.current > INTERVAL_MS) void muat(periode);
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => { clearInterval(iv); clearInterval(jam); document.removeEventListener("visibilitychange", onTerlihat); };
  }, [muat, periode, periodeAktif]);

  useEffect(() => () => ctrlRef.current?.abort(), []);

  // Nama DPJP (dpjpId → nama) — sekali.
  useEffect(() => {
    const ac = new AbortController();
    listDpjpTersedia(ac.signal)
      .then((rows) => { if (!ac.signal.aborted) setDokterNama(Object.fromEntries(rows.map((d) => [d.dokterId, d.nama]))); })
      .catch(() => { /* kartu tampil "DPJP belum ditetapkan" */ });
    return () => ac.abort();
  }, []);

  // Poli penugasan user login (SDM Assignment). Superuser/global/tanpa penugasan poli → null.
  useEffect(() => {
    if (!session || session.isSuperuser || session.isGlobal) return;
    const ac = new AbortController();
    listRuanganSaya(ac.signal)
      .then((rows) => {
        if (ac.signal.aborted) return;
        const polis = new Set<RJPoli>();
        for (const r of rows) { const p = rjPoliStrict(r.ruanganNama); if (p) polis.add(p); }
        setMilik(polis.size > 0 ? polis : null);
      })
      .catch(() => { /* tanpa pintasan Poli saya */ });
    return () => ac.abort();
  }, [session]);

  const hariIni = localYmd(new Date(now));
  const items = useMemo(() => (data?.kunjungan ?? []).map((k) => toItem(k, dokterNama, hariIni)), [data, dokterNama, hariIni]);
  const itemTertinggal = useMemo(
    () => tertinggal?.daftar.map((k) => toItem(k, dokterNama, hariIni)) ?? null,
    [tertinggal, dokterNama, hariIni],
  );
  const praLayanan = useMemo(() => items.filter((it) => diOrderMasuk(it.order)), [items]);
  const pascaLayanan = useMemo(() => items.filter((it) => !diOrderMasuk(it.order)), [items]);
  const ringkasan = useMemo(() => hitungRingkasan(items, periodeAktif, hariIni), [items, periodeAktif, hariIni]);
  const menunggu = ringkasan.belumDipanggil + ringkasan.dipanggil;
  const konsulBaru = data?.konsultasi ? data.konsultasi.filter((k) => k.status === "Terkirim").length : null;
  const poli: PoliPilihan = poliPilih ?? (milik ? "saya" : "Semua");

  const muatSemua = useCallback(() => {
    void muat(periode);
    void muatTertinggal();
  }, [muat, periode, muatTertinggal]);

  // ── Aksi antrean → transisi server (version-guarded) → tambal item dari respons ──
  const jalankan = useCallback(async (it: RJItem, aksi: AksiRJ): Promise<void> => {
    setBusy({ id: it.id, aksi });
    try {
      const u = await transitionKunjungan(it.id, aksi, it.version);
      setData((d) => d && { ...d, kunjungan: tambalKunjungan(d.kunjungan, u) });
      if (it.terlewat) await muatTertinggal();
      const ok: Record<AksiRJ, [string, string]> = {
        call: ["Pasien dipanggil", `${it.nama}${it.dokter ? ` ke ${it.dokter}` : ""}`],
        recall: ["Panggil ulang", it.nama],
        receive: ["Pasien diterima", `${it.nama} mulai dilayani — rekam medis dapat dibuka`],
      };
      toast.success(...ok[aksi]);
    } catch (e) {
      toast.error("Aksi gagal", e instanceof ApiError ? e.message : "Gagal memproses aksi");
      if (e instanceof ApiError && e.status === 409) muatSemua();
    } finally {
      setBusy(null);
    }
  }, [muatSemua, muatTertinggal]);

  const onAksi = useCallback((it: RJItem, aksi: AksiRJ) => {
    if (!busy) void jalankan(it, aksi);
  }, [busy, jalankan]);

  const semua = useMemo(() => [...(data?.kunjungan ?? []), ...(tertinggal?.daftar ?? [])], [data, tertinggal]);
  const pembatalan = usePembatalan(semua, muatSemua);
  const bolehBatal = (it: RJItem) => bolehTransisi(can, "cancel", it.status);
  function onBatal({ id }: RJItem) {
    const kunjungan = semua.find((k) => k.id === id);
    if (kunjungan) pembatalan.batalkan(kunjungan);
  }

  function pilihRingkasan(t: TujuanRingkasan) {
    if (t === "antrean") { setView("order"); setStatusOrder("Semua"); }
    else if (t === "konsultasi") setView("konsultasi");
    else { setView("worklist"); setStatusWorklist(t === "dilayani" ? "Dilayani" : t === "selesai" ? "Selesai" : "Semua"); }
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const jumlahTertinggal = itemTertinggal?.length ?? null;
  const tabs: TabRJ[] = [
    { key: "order", label: "Order masuk", ikon: Inbox, n: menunggu, nada: menunggu > 0 ? "amber" : null, baru: menunggu > 0 },
    { key: "worklist", label: "Worklist pasien", ikon: Users, n: pascaLayanan.length, nada: null },
    { key: "belum-selesai", label: "Belum selesai", ikon: CalendarClock, n: jumlahTertinggal, nada: jumlahTertinggal ? "amber" : null, ket: "dari hari sebelumnya" },
    { key: "konsultasi", label: "Konsultasi", ikon: MessageSquare, n: konsulBaru, nada: konsulBaru ? "sky" : null, baru: !!konsulBaru, ket: "menunggu diterima" },
  ];
  const berperiode = view === "order" || view === "worklist";
  const siap = data !== null;
  const gagalTotal = !memuat && !siap && galat !== null;
  const worklistProps = { poli, onPoli: setPoliPilih, milik, now, memuat, busy, onAksi, bolehBatal, onBatal };

  return (
    <TooltipProvider delayDuration={300}>
      <div data-accent="sky" className="@container flex flex-col gap-4 p-4 text-foreground sm:p-5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <Stethoscope className="size-4" />
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <h1 className="text-sm font-semibold">Rawat Jalan</h1>
            <p className="text-xs text-muted-foreground">Antrean poli, pasien yang sedang dilayani, dan konsultasi antar-SMF</p>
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
              onClick={() => { if (!memuat) muatSemua(); }}
              aria-disabled={memuat}
              className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
              Muat ulang<span className="sr-only"> data rawat jalan</span>
            </Button>
          </div>
        </header>

        <p role="status" aria-live="polite" className="sr-only">{umum}</p>

        {galat && (
          <GalatSederhana
            judul={siap ? "Gagal memperbarui — menampilkan data terakhir" : "Data rawat jalan gagal dimuat"}
            pesan={galat}
            onUlang={() => void muat(periode)}
          />
        )}

        {!gagalTotal && (
          <>
            <RingkasanRJ siap={siap} r={ringkasan} periodeAktif={periodeAktif} konsultasi={siap ? konsulBaru : 0} onPilih={pilihRingkasan} />

            <Tabs ref={tabsRef} value={view} onValueChange={setView} className="scroll-mt-4 gap-3">
              {/* Garis batas di TabsList sendiri (bukan pembungkus) agar garis bawah tab aktif tetap
                  menempel saat Periode turun ke baris berikutnya; garis bawah di bottom-0 supaya
                  tak terpotong overflow-x-auto (tab bergulir, tidak membungkus baris). */}
              <div className="flex flex-col gap-2 @3xl:flex-row @3xl:items-end @3xl:justify-between @3xl:gap-3">
                <TabsList variant="line" aria-label="Bagian rawat jalan" className="h-9 w-full justify-start overflow-x-auto border-b border-slate-200 p-0 @3xl:w-auto @3xl:flex-1">
                  {tabs.map(({ key, label, ikon: Ikon, n, nada, baru, ket }) => (
                    <TabsTrigger key={key} value={key} className="flex-none px-2.5 text-xs data-[state=active]:text-sky-800 after:bg-sky-700 group-data-[orientation=horizontal]/tabs:after:bottom-0">
                      <Ikon aria-hidden="true" className="size-3.5" />
                      {label}
                      {n !== null && siap && (
                        <span
                          className={cn(
                            "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums",
                            nada ? NADA_TAB[nada].lencana : "bg-slate-100 text-slate-600",
                          )}
                        >
                          {n}{key === "belum-selesai" && tertinggal?.lebih && "+"}
                          {ket && <span className="sr-only"> {ket}</span>}
                        </span>
                      )}
                      {nada && baru && view !== key && (
                        <span aria-hidden="true" className="relative -ml-0.5 flex size-1.5 self-start">
                          <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden", NADA_TAB[nada].denyut)} />
                          <span className={cn("relative inline-flex size-1.5 rounded-full", NADA_TAB[nada].titik)} />
                        </span>
                      )}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {berperiode && (
                  <div className="@3xl:pb-1.5">
                    <PeriodeRJ value={periode} onChange={setPeriode} rentangTerbuka={rentangTerbuka} onRentangTerbuka={setRentangTerbuka} />
                  </div>
                )}
              </div>

              {berperiode && (periodeAktif || data?.terpotong) && (
                <p className="text-[11px] text-slate-600">
                  {periodeAktif && (
                    <>Kunjungan <b className="font-semibold text-slate-800">{periode.dari ? fmtYmd(periode.dari) : "awal"}</b> – <b className="font-semibold text-slate-800">{periode.sampai ? fmtYmd(periode.sampai) : "sekarang"}</b> · {items.length} kunjungan. </>
                  )}
                  {data?.terpotong && <span className="text-amber-800">Menampilkan {BATAS} kunjungan aktif pertama — persempit periode bila pasien tidak terlihat.</span>}
                </p>
              )}

              <TabsContent value="order">
                <WorklistRJ mode="order" items={praLayanan} status={statusOrder} onStatus={setStatusOrder} periodeAktif={periodeAktif} {...worklistProps} />
              </TabsContent>
              <TabsContent value="worklist">
                <WorklistRJ mode="worklist" items={pascaLayanan} status={statusWorklist} onStatus={setStatusWorklist} periodeAktif={periodeAktif} {...worklistProps} />
              </TabsContent>
              <TabsContent value="belum-selesai">
                <BelumSelesaiRJ
                  {...worklistProps}
                  items={itemTertinggal}
                  lebih={tertinggal?.lebih ?? false}
                  memuat={memuatTertinggal}
                  galat={galatTertinggal}
                  onUlang={() => void muatTertinggal()}
                />
              </TabsContent>
              <TabsContent value="konsultasi">
                <KonsultasiMasuk items={siap ? data.konsultasi ?? (data.galatKonsul ? null : []) : null} galat={data?.galatKonsul ?? null} onUlang={() => void muat(periode)} />
              </TabsContent>
            </Tabs>
          </>
        )}

        {pembatalan.dialog}
      </div>
    </TooltipProvider>
  );
}
