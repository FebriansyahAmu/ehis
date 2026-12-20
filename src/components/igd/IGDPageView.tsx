"use client";

// Landing IGD (DB-driven) — orkestrator: ringkasan · tab Order masuk | Pasien di IGD | Ruangan & bed
// · dialog Triase / Terima / Batalkan. Sumber: GET /kunjungan?unit=IGD (aktif + selesai) · master
// ruangan tipe IGD · alokasi bed aktif · katalog dokter (DPJP). Galat muat: data terakhir yang
// berhasil TETAP tampil. Muat ulang lewat tombol, sesudah aksi, tiap 60 dtk selama tab terlihat, dan
// saat tab kembali terlihat. Order baru diumumkan (toast + live region); order P1 baru = peringatan.
// Komponen shadcn: Tabs · Button · Tooltip.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BedDouble, ClipboardPlus, Inbox, RotateCw, Siren, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { useSession } from "@/contexts/SessionContext";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { listKunjungan, transitionKunjungan, type KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { listRuanganByType } from "@/lib/api/ruangan";
import { listDokter } from "@/lib/api/dokter";
import { listActiveBedAllocations, type BedAllocationDTO } from "@/lib/api/bedAllocation";
import { listTriaseBelumTertaut, type TriasePraDTO } from "@/lib/api/triase";
import { localYmd } from "@/lib/time/localTime";
import type { LocationNode } from "@/components/master/ruangan/ruanganShared";
import { hitungOkupansi, hitungRingkasan, peringkat, petaBed, toItem, type IgdItem, type TriaseKode } from "./landing/igdLanding";
import { TriaseBelumDaftar } from "./landing/TriaseBelumDaftar";
import type { SubjekTriase } from "./landing/triase/subjekTriase";
import { RingkasanIGD, type TujuanRingkasan } from "./landing/RingkasanIGD";
import { WorklistIGD, type SaringTriase, type TahapPasien } from "./landing/WorklistIGD";
import { RuanganIGD } from "./landing/RuanganIGD";
import { TerimaPasienDialog } from "./landing/TerimaPasienDialog";
import { BatalOrderDialog } from "./landing/BatalOrderDialog";
import { TriaseDialog } from "./landing/triase/TriaseDialog";
import type { AksiIgd } from "./landing/KartuPasienIGD";

type View = "order" | "pasien" | "ruangan";

interface Data {
  kunjungan: KunjunganListItemDTO[];
  terpotong: boolean;
  rooms: LocationNode[] | null;
  galatRuang: string | null;
  alokasi: BedAllocationDTO[];
  /** Triase pra-pendaftaran 24 jam terakhir yang belum ditautkan ke kunjungan. */
  pra: TriasePraDTO[];
  galatPra: string | null;
}

const BATAS = 50;
const INTERVAL_MS = 60_000;
const isAbort = (e: unknown): boolean => e instanceof DOMException && e.name === "AbortError";

async function muatData(signal: AbortSignal, sebelumnya: Data | null): Promise<Data> {
  const kini = Date.now();
  const [aktif, selesai, ruang, alok, praHari, praKemarin] = await Promise.allSettled([
    listKunjungan({ unit: "IGD", status: "Registered,Queued,InService", limit: BATAS }, signal),
    listKunjungan({ unit: "IGD", status: "Completed", limit: BATAS }, signal),
    listRuanganByType("IGD", signal),
    listActiveBedAllocations("IGD", signal),
    // Hari ini + kemarin (lewat tengah malam) → disaring 24 jam terakhir.
    listTriaseBelumTertaut(localYmd(new Date(kini)), signal),
    listTriaseBelumTertaut(localYmd(new Date(kini - 86_400_000)), signal),
  ]);
  if (aktif.status === "rejected") throw aktif.reason; // sumber utama
  const sudah = new Set(aktif.value.items.map((k) => k.id));
  const tambahan = selesai.status === "fulfilled" ? selesai.value.items.filter((k) => !sudah.has(k.id)) : [];
  return {
    kunjungan: [...aktif.value.items, ...tambahan],
    terpotong: aktif.value.cursor !== null,
    rooms: ruang.status === "fulfilled" ? ruang.value : sebelumnya?.rooms ?? null,
    galatRuang: ruang.status === "rejected" ? pesanGalat(ruang.reason) : null,
    alokasi: alok.status === "fulfilled" ? alok.value : sebelumnya?.alokasi ?? [],
    pra:
      praHari.status === "fulfilled"
        ? [...praHari.value, ...(praKemarin.status === "fulfilled" ? praKemarin.value : [])]
            .filter((t) => kini - Date.parse(t.waktuTriase) <= 86_400_000)
            .sort((a, b) => peringkat(a.triageLevel) - peringkat(b.triageLevel) || a.waktuTriase.localeCompare(b.waktuTriase))
        : sebelumnya?.pra ?? [],
    galatPra: praHari.status === "rejected" ? pesanGalat(praHari.reason) : null,
  };
}

/** Peta Dokter.id → nama tampil (dokter aktif). Endpoint maks 50 per halaman → ikuti cursor. */
async function muatDokter(signal: AbortSignal): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  let cursor: string | undefined;
  for (let i = 0; i < 10; i++) {
    const { items, cursor: next } = await listDokter({ status: "Aktif", limit: 50, cursor }, signal);
    for (const d of items) map.set(d.id, d.namaTampil);
    if (!next) break;
    cursor = next;
  }
  return map;
}

export default function IGDPageView() {
  const { can } = useSession();
  const bolehTriase = can("clinical.igd", "create");
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [waktu, setWaktu] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [dokter, setDokter] = useState<ReadonlyMap<string, string>>(new Map());

  const [view, setView] = useState<View | null>(null); // null = ditentukan sesudah muat pertama
  const [triaseOrder, setTriaseOrder] = useState<SaringTriase>("Semua");
  const [triasePasien, setTriasePasien] = useState<SaringTriase>("Semua");
  const [tahap, setTahap] = useState<TahapPasien>("Dilayani");
  const [terima, setTerima] = useState<IgdItem | null>(null);
  const [batal, setBatal] = useState<IgdItem | null>(null);
  const [triase, setTriase] = useState<{ pasien: IgdItem | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [umum, setUmum] = useState("");

  const ctrlRef = useRef<AbortController | null>(null);
  const dataRef = useRef<Data | null>(null);
  const waktuRef = useRef(0);
  const orderLalu = useRef<Set<string> | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  const muat = useCallback(async () => {
    ctrlRef.current?.abort();
    const ac = new AbortController();
    ctrlRef.current = ac;
    setMemuat(true);
    try {
      const d = await muatData(ac.signal, dataRef.current);
      if (ac.signal.aborted) return;
      // Umumkan order BARU (bandingkan id dengan muatan sebelumnya).
      const order = d.kunjungan.filter((k) => k.status === "Registered" || k.status === "Queued");
      if (orderLalu.current) {
        const baru = order.filter((k) => !orderLalu.current!.has(k.id));
        if (baru.length > 0) {
          const p1 = baru.filter((k) => k.triaseLevel === 1).length;
          const pesan = `${baru.length} order IGD baru${p1 ? ` · ${p1} triase P1` : ""}`;
          setUmum(pesan);
          (p1 ? toast.warning : toast.info)("Order IGD masuk", pesan);
        }
      }
      orderLalu.current = new Set(order.map((k) => k.id));
      const t = Date.now();
      waktuRef.current = t;
      dataRef.current = d;
      setData(d);
      setWaktu(t);
      setNow(t);
      setGalat(null);
      setView((v) => v ?? (order.length > 0 ? "order" : "pasien"));
    } catch (e) {
      if (isAbort(e) || ac.signal.aborted) return;
      setGalat(pesanGalat(e)); // data terakhir dipertahankan
      setView((v) => v ?? "order");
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

  // Nama DPJP — sekali; gagal → kartu tampil "DPJP belum ditetapkan".
  useEffect(() => {
    const ac = new AbortController();
    muatDokter(ac.signal).then((m) => { if (!ac.signal.aborted) setDokter(m); }).catch(() => {});
    return () => ac.abort();
  }, []);

  const rooms = data?.rooms ?? null;
  const alokasi = useMemo(() => data?.alokasi ?? [], [data]);
  const dipakai = useMemo(() => new Set(alokasi.map((a) => a.bedId)), [alokasi]);
  const items = useMemo(() => {
    if (!data) return [];
    const lookup = {
      dokter,
      ruangan: new Map((data.rooms ?? []).map((r) => [r.id, r.name])),
      bed: petaBed(data.rooms ?? [], data.alokasi),
    };
    return data.kunjungan.map((k) => toItem(k, lookup));
  }, [data, dokter]);
  const order = useMemo(() => items.filter((it) => it.tahap === "Order"), [items]);
  const pasien = useMemo(() => items.filter((it) => it.tahap !== "Order"), [items]);
  const aktif = useMemo(() => items.filter((it) => it.tahap !== "Selesai"), [items]);
  const ringkasan = useMemo(() => hitungRingkasan(items, now), [items, now]);
  const okupansi = useMemo(() => (rooms ? hitungOkupansi(rooms, dipakai) : null), [rooms, dipakai]);
  const pra = useMemo(() => data?.pra ?? [], [data]);

  // ── Aksi ──
  const onAksi = useCallback((it: IgdItem, aksi: AksiIgd) => {
    if (busy) return;
    if (aksi === "triase") setTriase({ pasien: it });
    else if (aksi === "terima") setTerima(it);
    else setBatal(it);
  }, [busy]);

  async function transisi(it: IgdItem, aksi: "receive" | "cancel", bedId?: string) {
    if (busy) return;
    setBusy(true);
    try {
      await transitionKunjungan(it.id, aksi, it.version, { bedId });
      toast.success(aksi === "receive" ? "Pasien diterima" : "Order dibatalkan", aksi === "receive" ? `${it.nama} mulai ditangani — rekam medis dapat dibuka` : it.nama);
      if (aksi === "receive") { setTerima(null); setView("pasien"); setTahap("Dilayani"); } else setBatal(null);
      await muat();
    } catch (e) {
      toast.error(aksi === "receive" ? "Gagal menerima pasien" : "Gagal membatalkan order", e instanceof ApiError ? e.message : "Gagal memproses aksi");
      if (e instanceof ApiError && e.status === 409) void muat(); // versi basi / bed sudah dipakai → segarkan
    } finally {
      setBusy(false);
    }
  }

  // Sesudah triase tersimpan: tambal level di item (tanpa menunggu muat ulang) lalu segarkan.
  // Triase pra-pendaftaran → cukup muat ulang (masuk panel "Triase menunggu pendaftaran").
  function sesudahTriase(sub: SubjekTriase, level: TriaseKode) {
    if (sub.jenis !== "kunjungan") { setView("order"); void muat(); return; }
    const it = sub.item;
    const n = Number(level.slice(1));
    setData((d) => d && { ...d, kunjungan: d.kunjungan.map((k) => (k.id === it.id ? { ...k, triaseLevel: n } : k)) });
    setTerima((t) => (t && t.id === it.id ? { ...t, triase: level } : t));
    void muat();
  }

  function pilihRingkasan(t: TujuanRingkasan) {
    if (t === "order") { setView("order"); setTriaseOrder("Semua"); }
    else if (t === "kritis") {
      const adaOrder = order.some((it) => it.triase === "P1");
      if (adaOrder) { setView("order"); setTriaseOrder("P1"); } else { setView("pasien"); setTahap("Dilayani"); setTriasePasien("P1"); }
    } else if (t === "bed") setView("ruangan");
    else { setView("pasien"); setTahap(t === "selesai" ? "Selesai" : "Dilayani"); setTriasePasien("Semua"); }
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const tabs: { key: View; label: string; ikon: LucideIcon; n: number | null; sorot: "amber" | "rose" | null }[] = [
    {
      key: "order", label: "Order masuk", ikon: Inbox, n: order.length + pra.length,
      sorot: order.some((it) => it.triase === "P1") || pra.some((t) => t.triageLevel === "P1") ? "rose" : order.length + pra.length > 0 ? "amber" : null,
    },
    { key: "pasien", label: "Pasien di IGD", ikon: Users, n: ringkasan.dilayani, sorot: null },
    { key: "ruangan", label: "Ruangan & bed", ikon: BedDouble, n: okupansi ? okupansi.tersedia : null, sorot: null },
  ];
  const siap = data !== null;
  const gagalTotal = !memuat && !siap && galat !== null;
  const aktifView: View = view ?? "order";
  const aksiProps = { onAksi, bolehTriase };

  return (
    <TooltipProvider delayDuration={300}>
      <div data-accent="sky" className="@container flex flex-col gap-4 p-4 text-foreground sm:p-5">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
            <Siren className="size-4" />
          </span>
          <div className="min-w-0 flex-1 basis-60">
            <h1 className="text-sm font-semibold">Instalasi Gawat Darurat</h1>
            <p className="text-xs text-muted-foreground">Order dari pendaftaran, pasien yang sedang ditangani, dan ketersediaan bed</p>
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
              Muat ulang<span className="sr-only"> data IGD</span>
            </Button>
            {bolehTriase && (
              <Button size="xs" onClick={() => setTriase({ pasien: null })} disabled={!siap}>
                <ClipboardPlus aria-hidden="true" /> Triase
              </Button>
            )}
          </div>
        </header>

        <p role="status" aria-live="polite" className="sr-only">{umum}</p>

        {galat && (
          <GalatSederhana
            judul={siap ? "Gagal memperbarui — menampilkan data terakhir" : "Data IGD gagal dimuat"}
            pesan={galat}
            onUlang={() => void muat()}
          />
        )}

        {!gagalTotal && (
          <>
            <RingkasanIGD siap={siap} r={ringkasan} bed={okupansi} onPilih={pilihRingkasan} />

            <Tabs ref={tabsRef} value={aktifView} onValueChange={(v) => setView(v as View)} className="scroll-mt-4 gap-3">
              {/* Garis batas di TabsList; garis bawah tab aktif di bottom-0 agar tak terpotong
                  overflow-x-auto (tab bergulir, tidak membungkus baris). */}
              <TabsList variant="line" aria-label="Bagian IGD" className="h-9 w-full justify-start overflow-x-auto border-b border-slate-200 p-0">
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
                        {key === "ruangan" && <span className="sr-only"> bed tersedia</span>}
                      </span>
                    )}
                    {sorot && aktifView !== key && (
                      <span aria-hidden="true" className="relative -ml-0.5 flex size-1.5 self-start">
                        <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden", sorot === "rose" ? "bg-rose-400" : "bg-amber-400")} />
                        <span className={cn("relative inline-flex size-1.5 rounded-full", sorot === "rose" ? "bg-rose-600" : "bg-amber-500")} />
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>

              {data?.terpotong && aktifView !== "ruangan" && (
                <p className="text-[11px] text-amber-800">Menampilkan {BATAS} kunjungan aktif pertama — sebagian pasien mungkin belum terlihat.</p>
              )}

              <TabsContent value="order" className="flex flex-col gap-3">
                <TriaseBelumDaftar items={pra} now={now} galat={data?.galatPra ?? null} />
                <WorklistIGD
                  mode="order" items={order} triase={triaseOrder} onTriase={setTriaseOrder}
                  tahap="Dilayani" onTahap={() => {}} now={now} memuat={memuat} {...aksiProps}
                />
              </TabsContent>
              <TabsContent value="pasien">
                <WorklistIGD
                  mode="pasien" items={pasien} triase={triasePasien} onTriase={setTriasePasien}
                  tahap={tahap} onTahap={setTahap} now={now} memuat={memuat} {...aksiProps}
                />
              </TabsContent>
              <TabsContent value="ruangan" className="@container">
                <RuanganIGD rooms={rooms} alokasi={alokasi} memuat={memuat} galat={data?.galatRuang ?? null} onUlang={() => void muat()} />
              </TabsContent>
            </Tabs>
          </>
        )}

        <TerimaPasienDialog
          item={terima}
          rooms={rooms ?? []}
          dipakai={dipakai}
          busy={busy}
          bolehTriase={bolehTriase}
          onConfirm={(bedId) => { if (terima) void transisi(terima, "receive", bedId); }}
          onTriase={(it) => setTriase({ pasien: it })}
          onClose={() => setTerima(null)}
        />
        <BatalOrderDialog
          item={batal}
          busy={busy}
          onConfirm={() => { if (batal) void transisi(batal, "cancel"); }}
          onClose={() => setBatal(null)}
        />
        <TriaseDialog
          open={triase !== null}
          pasien={triase?.pasien ?? null}
          kandidat={aktif}
          now={now}
          onClose={() => setTriase(null)}
          onTersimpan={(sub, dto) => sesudahTriase(sub, dto.triageLevel)}
        />
      </div>
    </TooltipProvider>
  );
}
