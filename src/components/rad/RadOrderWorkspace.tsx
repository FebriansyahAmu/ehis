"use client";

// Halaman detail order Radiologi: kepala (RadOrderHeader) + navigasi samping (RadOrderTabs) + isi tab.
// Verifikasi identitas dan ekspertise satu tab berlangkah; akuisisi, citra, kontras, dan riwayat di tab lain. Data = DTO
// server apa adanya (order + ekspertise + akuisisi). Muat ulang yang gagal mempertahankan data terakhir;
// isian belum disimpan dijaga saat keluar halaman.

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import HasilRadiologiDialog, { type DataCetakRad } from "@/components/cetakan/hasilRadiologi/HasilRadiologiDialog";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { useSession } from "@/contexts/SessionContext";
import { ApiError } from "@/lib/api/client";
import { getKontras } from "@/lib/api/rad/kontras";
import { getRadAkuisisi } from "@/lib/api/rad/radAkuisisi";
import { getRadOrder, listRadWorklist } from "@/lib/api/rad/radOrder";
import { getRadResult } from "@/lib/api/rad/radResult";
import type { KontrasDTO } from "@/lib/schemas/rad/kontras";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { AkuisisiPane } from "./detail/AkuisisiPane";
import { CitraPane } from "./detail/citra/CitraPane";
import { EkspertisePane } from "./detail/ekspertise/EkspertisePane";
import { ID_PENANDA_NAMA } from "./detail/ekspertise/LangkahIdentitas";
import { KontrasPane } from "./detail/kontras/KontrasPane";
import { dibatalkan, type DetailRad, type RiwayatRad, type TabRad } from "./detail/radDetail";
import { RiwayatPane } from "./detail/RiwayatPane";
import { toRadItem } from "./landing/radLanding";
import RadOrderHeader from "./RadOrderHeader";
import RadOrderTabs from "./RadOrderTabs";
import { useRadRoster } from "./useRadRoster";

const BERANDA = "/ehis-care/radiologi";

/** Tanpa izin baca (403) = data tertutup, bukan kegagalan. */
async function bilaBoleh<T>(janji: Promise<T | null>): Promise<{ data: T | null; tertutup: boolean }> {
  try {
    return { data: await janji, tertutup: false };
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return { data: null, tertutup: true };
    throw e;
  }
}

async function muatDetail(id: string, signal: AbortSignal): Promise<DetailRad> {
  const [order, hasil, akuisisi, kontras] = await Promise.all([
    getRadOrder(id, signal), bilaBoleh(getRadResult(id, signal)), bilaBoleh(getRadAkuisisi(id, signal)),
    // Data kontras yang gagal dimuat ditulis terang di tabnya, bukan menggagalkan seluruh halaman.
    getKontras(id, signal).catch(() => "galat" as const),
  ]);
  return { order, item: toRadItem(order), hasil: hasil.data, hasilTertutup: hasil.tertutup, akuisisi: akuisisi.data, kontras };
}

export default function RadOrderWorkspace({ id }: { id: string }) {
  const [detail, setDetail] = useState<DetailRad | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(true);
  const [kunci, setKunci] = useState(0);
  const adaData = useRef(false);

  useEffect(() => {
    const ac = new AbortController();
    muatDetail(id, ac.signal)
      .then((d) => {
        if (ac.signal.aborted) return;
        adaData.current = true;
        setDetail(d);
        setGalat(null);
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        const pesan = e instanceof ApiError ? e.message : "Periksa koneksi lalu coba lagi.";
        if (adaData.current) toast.error("Gagal memuat ulang", pesan);
        else setGalat(e instanceof ApiError && e.status === 404 ? "tidak-ada" : pesan);
      })
      .finally(() => { if (!ac.signal.aborted) setSibuk(false); });
    return () => ac.abort();
  }, [id, kunci]);

  const muatUlang = useCallback(() => { setSibuk(true); setKunci((k) => k + 1); }, []);

  const setKontras = useCallback((kontras: KontrasDTO) => setDetail((d) => (d ? { ...d, kontras } : d)), []);

  if (detail) return <Isi key={detail.order.id} detail={detail} onSegar={muatUlang} onKontras={setKontras} />;
  if (galat) return <Gagal tidakAda={galat === "tidak-ada"} pesan={galat} sibuk={sibuk} onCoba={muatUlang} />;
  return <Kerangka />;
}

function Isi({ detail, onSegar, onKontras }: { detail: DetailRad; onSegar: () => void; onKontras: (k: KontrasDTO) => void }) {
  const { order } = detail;
  const router = useRouter();
  const { session, loading: memuatSesi } = useSession();
  const roster = useRadRoster(order.id);
  const [tab, setTab] = useState<TabRad>("laporan");
  const [riwayat, setRiwayat] = useState<RiwayatRad>(null);
  const [kunciRiwayat, setKunciRiwayat] = useState(0);
  const [bukaRiwayat, setBukaRiwayat] = useState<string | null>(null);
  const [cetak, setCetak] = useState<DataCetakRad | null>(null);
  const [drafKotor, setDrafKotor] = useState(false);
  const [akuisisiKotor, setAkuisisiKotor] = useState(false);
  const [kontrasKotor, setKontrasKotor] = useState(false);
  const [tanyaKeluar, setTanyaKeluar] = useState(false);
  const gulir = useRef<HTMLElement>(null);

  const kotor = drafKotor || akuisisiKotor || kontrasKotor;
  // Selama roster/sesi dimuat jangan menampilkan peringatan penugasan; server tetap memeriksa.
  const ditugaskan = roster.loading || memuatSesi || !session || session.isSuperuser || session.isGlobal || roster.isAssigned(session.pegawaiId);

  useEffect(() => {
    const ac = new AbortController();
    listRadWorklist({ noRM: order.noRM }, ac.signal)
      .then((r) => {
        if (ac.signal.aborted) return;
        setRiwayat(r.filter((o) => o.id !== order.id && !dibatalkan(o.status)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      })
      .catch(() => { if (!ac.signal.aborted) setRiwayat("galat"); });
    return () => ac.abort();
  }, [order.id, order.noRM, kunciRiwayat]);

  useEffect(() => {
    if (!kotor) return;
    const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [kotor]);

  function pindah(t: TabRad) {
    setTab(t);
    gulir.current?.scrollTo({ top: 0 });
  }
  function keIdentitas() {
    pindah("laporan");
    requestAnimationFrame(() => document.getElementById(ID_PENANDA_NAMA)?.focus());
  }
  function keluar(e: MouseEvent) {
    if (!kotor || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    setTanyaKeluar(true);
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <RadOrderHeader detail={detail} onKeluar={keluar} />
      <RadOrderTabs
        detail={detail}
        active={tab}
        onTab={pindah}
        kotor={[...(drafKotor ? ["laporan" as const] : []), ...(akuisisiKotor ? ["akuisisi" as const] : []), ...(kontrasKotor ? ["kontras" as const] : [])]}
        refIsi={gulir}
      >
        {/* Laporan, akuisisi & kontras tetap terpasang supaya isian tidak hilang saat berpindah tab. */}
        <div hidden={tab !== "laporan"}>
          <EkspertisePane
            detail={detail}
            roster={roster}
            ditugaskan={ditugaskan}
            sebelumnya={riwayat}
            onSegar={onSegar}
            onKotor={setDrafKotor}
            onCetak={() => { if (detail.hasil) setCetak({ order, hasil: detail.hasil }); }}
            onBukaAkuisisi={() => pindah("akuisisi")}
            onBukaKontras={() => pindah("kontras")}
            onBukaRiwayat={(oid) => { setBukaRiwayat(oid ?? null); pindah("riwayat"); }}
          />
        </div>
        <div hidden={tab !== "akuisisi"}>
          <AkuisisiPane detail={detail} roster={roster} ditugaskan={ditugaskan} pegawaiId={session?.pegawaiId ?? null} onSegar={onSegar} onKotor={setAkuisisiKotor} onKeIdentitas={keIdentitas} />
        </div>
        {tab === "citra" && <CitraPane detail={detail} />}
        <div hidden={tab !== "kontras"}>
          <KontrasPane
            detail={detail} roster={roster} ditugaskan={ditugaskan} pegawaiId={session?.pegawaiId ?? null} atasNamaAkun={!!session && (session.isSuperuser || session.isGlobal)}
            onData={onKontras} onKotor={setKontrasKotor} onKeIdentitas={keIdentitas} onSegar={onSegar}
          />
        </div>
        {tab === "riwayat" && (
          <RiwayatPane detail={detail} riwayat={riwayat} buka={bukaRiwayat} onBuka={setBukaRiwayat} onCetak={setCetak} onMuatUlang={() => { setRiwayat(null); setKunciRiwayat((k) => k + 1); }} />
        )}
      </RadOrderTabs>

      <HasilRadiologiDialog data={cetak} onTutup={() => setCetak(null)} />

      <Dialog open={tanyaKeluar} onOpenChange={setTanyaKeluar}>
        <DialogContent data-accent="teal" className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm">Isian belum disimpan</DialogTitle>
            <DialogDescription className="text-xs">Perubahan pada order {order.namaPasien} hilang bila Anda keluar sekarang.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="xs" className={SENTUH} onClick={() => setTanyaKeluar(false)}>Lanjutkan mengisi</Button>
            <Button variant="destructive" size="xs" className={SENTUH} onClick={() => router.push(BERANDA)}>Buang &amp; keluar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Kerangka() {
  return (
    <div aria-busy="true" aria-label="Memuat order" className="flex h-full flex-col bg-slate-50">
      <div className="flex h-44 shrink-0 flex-col gap-3 border-b border-slate-200 bg-white p-4"><Skeleton className="h-8 w-72" /><Skeleton className="h-8 w-full max-w-3xl" /><Skeleton className="h-9 w-full" /></div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-56 shrink-0 flex-col gap-2 border-r border-slate-200 bg-white p-3 md:flex"><Skeleton className="h-12 rounded-xl" />{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-8" />)}</div>
        <div className="flex flex-1 flex-col gap-3 p-5"><Skeleton className="h-28 rounded-xl" /><Skeleton className="h-80 rounded-xl" /></div>
      </div>
    </div>
  );
}

function Gagal({ tidakAda, pesan, sibuk, onCoba }: { tidakAda: boolean; pesan: string; sibuk: boolean; onCoba: () => void }) {
  return (
    <div data-accent="teal" role="alert" className="flex h-full flex-col items-center justify-center gap-1.5 bg-slate-50 px-6 text-center">
      <span aria-hidden="true" className="mb-1 flex size-10 items-center justify-center rounded-full bg-rose-50 text-rose-600"><AlertTriangle className="size-5" /></span>
      <h1 className="text-sm font-semibold text-slate-900">{tidakAda ? "Order radiologi tidak ditemukan" : "Order gagal dimuat"}</h1>
      {!tidakAda && <p className="text-xs text-muted-foreground">{pesan}</p>}
      <div className="mt-2 flex gap-2">
        <Button asChild variant="outline" size="xs" className={cn(SENTUH, "bg-white")}><Link href={BERANDA}><ArrowLeft aria-hidden="true" />Kembali</Link></Button>
        {!tidakAda && <Button size="xs" className={SENTUH} disabled={sibuk} onClick={onCoba}><RefreshCw aria-hidden="true" />Coba lagi</Button>}
      </div>
    </div>
  );
}
