"use client";

// Ruang kerja klaim (/ehis-eklaim/klaim/[id]) — PRD-EKLAIM §8. Lima tab sesuai urutan kerja koder:
//   Koding iDRG (C-A06/07/08) → Koding INA-CBG (C-A09/10/11 + kartu Final klaim C-A12) → Tarif RS (C-D03) ·
//   Berkas klaim (C-A26, dimuat saat tab pertama dibuka) · Catatan & komentar (C-A23). Klaim ber-diagnosa TB: kartu Register SITB (C-A20) di atas kedua tab koding.
// • Data klaim, koneksi, dan catatan dimuat bersamaan (Promise.allSettled — satu gagal tidak mengosongkan
//   yang lain); hasil aksi di tab mana pun memperbarui klaim di sini.
// • Draf koding iDRG & INA-CBG dipegang di sini (useDraftKoding) supaya tidak hilang saat pindah tab;
//   menutup halaman dengan perubahan → peringatan peramban.
// • Tab: varian garis, aktivasi manual (memilih tab memperbarui URL `?tab=`), satu baris yang bisa digulir
//   (tab terpilih digulir ke tampilan), penanda aktif = garis bawah dari border pseudo-elemen. Tab bawaan
//   mengikuti tahap klaim saat dibuka (tidak berpindah sendiri sesudah aksi). Lencana tab: titik amber = belum disimpan · angka rose = kode IM · centang = final.
// • Tab yang pernah dibuka tetap terpasang (state dialog/proses tidak hilang), disembunyikan bila tidak aktif.
// • Data klaim basi (data EHIS berubah) → banner + "Kirim ulang data" (final diblokir sampai dikirim ulang).
// • Mode data contoh (NEXT_PUBLIC_EKLAIM_SUMBER=contoh): semua aksi = simulasi di browser ini. Sumber server:
//   fitur dibuka bertahap (`fiturTersedia`) — detail/tarif/kirim ulang data + koding iDRG & cari kode + grouping,
//   top-up, final & re-edit iDRG + import, koding, grouping, special CMG, final & re-edit INA-CBG + final & buka
//   final klaim + validasi SITB + catatan & komentar + berkas klaim sudah lewat BFF (banner StatusFiturServer).
// • Izin per aksi = RBAC × fitur tersedia: koding iDRG/INA-CBG & validasi SITB (eklaim.koding:update) terpisah dari import,
//   grouping, final & re-edit (eklaim.grouping:update) dan final klaim verifikator (eklaim.final:update); berkas
//   klaim: tarik & unggah (eklaim.berkas:create) · keterangan (eklaim.berkas:update) · hapus (eklaim.berkas:delete).
// Komponen shadcn: Tabs · Button · Skeleton · Empty · Spinner + kartu/dialog di folder ini.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Code2, FileSearch, FlaskConical, FolderOpen, Layers, MessagesSquare, Receipt, RefreshCw, RotateCcw, XCircle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCan } from "@/components/auth/Can";
import { ApiError } from "@/lib/api/client";
import { listCatatan } from "@/lib/api/eklaim/catatan";
import { SUMBER_EKLAIM, aturUlangDataContoh, fiturTersedia, getKlaim, getKoneksi, kirimUlangData } from "@/lib/api/eklaim/klaim";
import { praCekIdrg } from "@/lib/eklaim/praCekIdrg";
import type { CatatanKlaimDTO } from "@/lib/schemas/eklaim/catatan";
import type { KlaimDetailDTO, KlaimTahap, KoneksiDTO } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import PanelSamping from "../klaimDetail/PanelSamping";
import { KELAS_GALAT_INFO, angka } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";
import BerkasKlaim from "./berkas/BerkasKlaim";
import CatatanKomentar from "./catatan/CatatanKomentar";
import { komentarTerbuka } from "./catatan/catatanLabel";
import CatatanRingkas from "./catatan/CatatanRingkas";
import FinalKlaimKartu from "./FinalKlaimKartu";
import KepalaRuangKerja from "./KepalaRuangKerja";
import { TAHAP_KODING, TAHAP_REEDIT } from "./kodingDraft";
import PraCekPanel from "./PraCekPanel";
import RingkasanTarif from "./RingkasanTarif";
import SitbKartu from "./SitbKartu";
import StatusFiturServer from "./StatusFiturServer";
import TabIdrg from "./TabIdrg";
import TabInacbg from "./TabInacbg";
import TarifRs from "./TarifRs";
import { hitungTarifRs } from "./tarifRsData";
import { useDraftKoding } from "./useDraftKoding";

const TAB = ["idrg", "inacbg", "tarif", "berkas", "catatan"] as const;
type TabKunci = (typeof TAB)[number];
const isTab = (v: unknown): v is TabKunci => typeof v === "string" && (TAB as readonly string[]).includes(v);

const INFO_TAB: Record<TabKunci, { label: string; Ikon: LucideIcon }> = {
  idrg: { label: "Koding iDRG", Ikon: Code2 },
  inacbg: { label: "Koding INA-CBG", Ikon: Layers },
  tarif: { label: "Tarif RS", Ikon: Receipt },
  berkas: { label: "Berkas klaim", Ikon: FolderOpen },
  catatan: { label: "Catatan & komentar", Ikon: MessagesSquare },
};

const tabBawaan = (tahap: KlaimTahap): TabKunci => (tahap === "Draft" || tahap === "IdrgGrouped" ? "idrg" : "inacbg");

interface Muat {
  kunci: string;
  waktu: number;
  klaim: KlaimDetailDTO | null;
  koneksi: KoneksiDTO | null;
  catatan: CatatanKlaimDTO[] | null;
  galat: string | null;
  galatCatatan: string | null;
  tidakAda: boolean;
  /** Tab bawaan dari tahap klaim saat muat PERTAMA — dibekukan supaya tab tidak berpindah sendiri sesudah aksi. */
  tabMula: TabKunci | null;
}

function Kerangka() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-14 rounded-xl" />
      <Skeleton className="h-8 w-96 max-w-full rounded-lg" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function Lencana({
  tab,
  klaim,
  dirty,
  sisaIm,
  catatan,
  berkasKurang,
}: {
  tab: TabKunci;
  klaim: KlaimDetailDTO;
  dirty: boolean;
  sisaIm: number;
  catatan: CatatanKlaimDTO[] | null;
  berkasKurang: number | null;
}) {
  const titik = dirty && (
    <span className="flex items-center">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
      <span className="sr-only">, belum disimpan</span>
    </span>
  );
  const final = (ya: boolean | undefined) =>
    ya && (
      <span className="flex items-center">
        <CheckCircle2 aria-hidden="true" className="size-3.5 text-emerald-600" />
        <span className="sr-only">, final</span>
      </span>
    );
  const angkaPil = (n: number, nada: string, ket: string) =>
    n > 0 && (
      <span className={cn("rounded-full px-1.5 text-[10px] leading-4 font-semibold tabular-nums", nada)}>
        {angka(n)}
        <span className="sr-only"> {ket}</span>
      </span>
    );
  if (tab === "idrg") return <>{titik || final(klaim.idrg?.final)}</>;
  if (tab === "inacbg") return <>{titik || angkaPil(sisaIm, "bg-rose-100 text-rose-800", "kode IM perlu diganti") || final(klaim.inacbg?.final)}</>;
  if (tab === "tarif")
    return (
      hitungTarifRs(klaim).penghalang.length > 0 && (
        <span className="flex items-center">
          <AlertTriangle aria-hidden="true" className="size-3.5 text-amber-600" />
          <span className="sr-only">, perlu perhatian</span>
        </span>
      )
    );
  if (tab === "berkas") return <>{angkaPil(berkasKurang ?? 0, "bg-amber-100 text-amber-900", "dokumen wajib belum lengkap")}</>;
  return <>{angkaPil(catatan ? komentarTerbuka(catatan) : 0, "bg-amber-100 text-amber-900", "komentar terbuka")}</>;
}

export default function RuangKerjaKlaim({ id, tabAwal }: { id: string; tabAwal?: string }) {
  const can = useCan();
  const izinKoding = can("eklaim.koding", "update");
  const izinCatatan = can("eklaim.catatan", "create");
  const izinGrouping = can("eklaim.grouping", "update");
  const izinFinal = can("eklaim.final", "update");
  const izinBerkas = fiturTersedia("berkas");
  const izinTarikBerkas = izinBerkas && can("eklaim.berkas", "create");
  const izinUbahBerkas = izinBerkas && can("eklaim.berkas", "update");
  const izinHapusBerkas = izinBerkas && can("eklaim.berkas", "delete");

  const [putaran, setPutaran] = useState(0);
  const [muat, setMuat] = useState<Muat | null>(null);
  const [tabPilih, setTabPilih] = useState<TabKunci | null>(isTab(tabAwal) ? tabAwal : null);
  const [dikunjungi, setDikunjungi] = useState<ReadonlySet<TabKunci>>(() => new Set(isTab(tabAwal) ? [tabAwal] : []));
  const [kirimUlangProses, setKirimUlangProses] = useState(false);
  const [umum, setUmum] = useState("");
  const [berkasKurang, setBerkasKurang] = useState<number | null>(null);

  const kunci = `${id}|${putaran}`;
  const memuat = muat?.kunci !== kunci;
  const ulang = useCallback(() => setPutaran((n) => n + 1), []);

  useEffect(() => {
    const ac = new AbortController();
    const k = `${id}|${putaran}`;
    void Promise.allSettled([getKlaim(id, ac.signal), getKoneksi(ac.signal), listCatatan(id, ac.signal)]).then(([klaim, koneksi, catatan]) => {
      if (ac.signal.aborted) return;
      const tidakAda = klaim.status === "rejected" && klaim.reason instanceof ApiError && klaim.reason.status === 404;
      setMuat((p) => ({
        kunci: k,
        waktu: Date.now(),
        klaim: klaim.status === "fulfilled" ? klaim.value : tidakAda ? null : (p?.klaim ?? null),
        koneksi: koneksi.status === "fulfilled" ? koneksi.value : (p?.koneksi ?? null),
        catatan: catatan.status === "fulfilled" ? catatan.value : (p?.catatan ?? null),
        galat: klaim.status === "rejected" && !tidakAda ? pesanGalat(klaim.reason) : null,
        galatCatatan: catatan.status === "rejected" && !tidakAda ? pesanGalat(catatan.reason) : null,
        tidakAda,
        tabMula: p?.tabMula ?? (klaim.status === "fulfilled" ? tabBawaan(klaim.value.tahap) : null),
      }));
    });
    return () => ac.abort();
  }, [id, putaran]);

  const klaim = muat?.klaim ?? null;
  const idrg = useDraftKoding(klaim, "idrg");
  const inacbg = useDraftKoding(klaim, "inacbg");
  const adaPerubahan = Boolean(idrg?.dirty || inacbg?.dirty);

  useEffect(() => {
    if (!adaPerubahan) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [adaPerubahan]);

  const modeContoh = muat?.koneksi?.sumber === "contoh";
  // Sumber server: fitur yang belum punya backend → hanya-baca (bukan simulasi diam-diam).
  const sumberServer = SUMBER_EKLAIM === "server";
  const izinKodingIdrg = izinKoding && fiturTersedia("kodingIdrg");
  const kunciGrouping = !fiturTersedia("groupingIdrg")
    ? "Grouping, top-up, final, dan re-edit iDRG lewat server menyusul pada tahap berikutnya."
    : !izinGrouping
      ? "Tanpa izin grouping — grouping, top-up, dan final iDRG dilakukan koder yang berwenang."
      : null;
  const kunciGroupingInacbg = !fiturTersedia("inacbg")
    ? "Import, grouping, final, dan re-edit INA-CBG lewat server menyusul pada tahap berikutnya."
    : !izinGrouping
      ? "Tanpa izin grouping — import, grouping, special CMG, dan final INA-CBG dilakukan koder yang berwenang."
      : null;
  const kunciFinal = !fiturTersedia("finalKlaim")
    ? "Final klaim lewat server menyusul pada tahap berikutnya."
    : !izinFinal
      ? "Tanpa izin final klaim — final dan buka final dilakukan verifikator yang berwenang."
      : null;
  const kunciSitb = !fiturTersedia("sitb")
    ? "Validasi SITB lewat server menyusul pada tahap berikutnya."
    : !izinKoding
      ? "Tanpa izin koding — validasi SITB dilakukan koder yang berwenang."
      : null;
  const tab: TabKunci = tabPilih ?? muat?.tabMula ?? "idrg";
  const umumkan = useCallback((teks: string) => setUmum((p) => (p === teks ? `${teks} ` : teks)), []);
  const terapkan = useCallback((k: KlaimDetailDTO) => setMuat((p) => (p ? { ...p, klaim: k, galat: null, waktu: Date.now() } : p)), []);
  const aturCatatan = useCallback((daftar: CatatanKlaimDTO[]) => setMuat((p) => (p ? { ...p, catatan: daftar, galatCatatan: null } : p)), []);

  const gantiTab = (v: string) => {
    if (!isTab(v)) return;
    setTabPilih(v);
    // Tab sebelumnya tetap terpasang (state dialog/proses tidak hilang).
    setDikunjungi((s) => (s.has(v) && s.has(tab) ? s : new Set([...s, tab, v])));
    // replaceState: Next.js menyinkronkan URL tanpa memuat ulang segmen dari server.
    window.history.replaceState(null, "", `${window.location.pathname}?tab=${v}`);
    window.requestAnimationFrame(() =>
      document.querySelector(`[data-tab="${v}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" } as ScrollIntoViewOptions),
    );
  };

  /** Pindah tab dari tombol di dalam panel: tombolnya ikut tersembunyi → fokus ke pemicu tab tujuan. */
  const bukaTab = (v: TabKunci) => {
    gantiTab(v);
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-tab="${v}"]`)?.focus());
  };

  const kirimUlang = async () => {
    if (!klaim || kirimUlangProses) return;
    setKirimUlangProses(true);
    try {
      terapkan(await kirimUlangData(klaim.id, klaim.version));
      toast.success("Data klaim dikirim ulang", "Data terbaru dari EHIS sudah ada di E-Klaim");
    } catch (e) {
      toast.error("Data klaim gagal dikirim ulang", pesanGalat(e));
    } finally {
      setKirimUlangProses(false);
    }
  };

  const aturUlang = async () => {
    await aturUlangDataContoh();
    idrg?.batalkan();
    inacbg?.batalkan();
    toast.info("Data contoh dikembalikan ke awal");
    ulang();
  };

  // ── Tampilan ──────────────────────────────────────────────

  if (muat?.tidakAda) {
    return (
      <div data-accent="teal" className="p-4 sm:p-5">
        <Empty className="rounded-xl bg-white py-12 ring-1 ring-slate-200/70">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileSearch aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-sm">Klaim tidak ditemukan</EmptyTitle>
            <EmptyDescription className="text-xs">Klaim mungkin sudah dihapus, atau data contoh baru saja diatur ulang.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild size="sm" variant="outline">
              <Link href="/ehis-eklaim/klaim?tab=klaim">
                <ArrowLeft aria-hidden="true" />
                Kembali ke daftar klaim
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  if (!klaim || !idrg || !inacbg) {
    return (
      <div data-accent="teal" aria-busy={!muat?.galat || undefined} className="flex flex-col gap-4 p-4 sm:p-5">
        {muat?.galat ? <GalatSederhana judul="Klaim gagal dimuat" pesan={muat.galat} onUlang={ulang} /> : <Kerangka />}
      </div>
    );
  }

  const temuan = idrg.draft.dx.length > 0 ? praCekIdrg({ dx: idrg.draft.dx.map((b) => b.kode), px: idrg.draft.px.map((b) => b.kode), gender: klaim.pasien.gender, umurTahun: klaim.pasien.umurTahun }) : [];
  const sisaIm = [...inacbg.draft.dx, ...inacbg.draft.px].filter((b) => b.tidakBerlakuInacbg).length;
  const galatLain = klaim.galat && klaim.galat.kelas !== "grouping" ? klaim.galat : null;
  const bisaKirimUlang = izinKoding && [...TAHAP_KODING.idrg, ...TAHAP_REEDIT.idrg].includes(klaim.tahap);
  const terpasang = (t: TabKunci) => t === tab || dikunjungi.has(t);

  const ringkasTarif = <RingkasanTarif klaim={klaim} onBuka={() => bukaTab("tarif")} />;
  const ringkasCatatan = <CatatanRingkas catatan={muat?.catatan ?? null} onBuka={() => bukaTab("catatan")} />;
  const kartuSitb = (
    <SitbKartu klaim={klaim} kunci={kunciSitb} modeContoh={modeContoh} sibukLuar={kirimUlangProses} onKlaim={terapkan} umumkan={umumkan} />
  );

  return (
    <div data-accent="teal" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <KepalaRuangKerja klaim={klaim} waktuMuat={muat?.waktu ?? 0} memuat={memuat} onMuatUlang={ulang} umumkan={umumkan} />

      {modeContoh && (
        <div role="note" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-950">
          <FlaskConical aria-hidden="true" className="size-3.5 shrink-0 text-sky-700" />
          <p className="min-w-0 flex-1 basis-72">
            <span className="font-semibold">Simulasi.</span> Server E-Klaim belum tersambung — pencarian kode, grouper iDRG &amp;
            INA-CBG, top-up, special CMG, final, dan catatan memakai data contoh di browser ini. Kode &amp; tarif hanya ilustrasi.
          </p>
          <Button variant="ghost" size="xs" onClick={() => void aturUlang()} className="text-sky-900 hover:bg-sky-100">
            <RotateCcw aria-hidden="true" />
            Atur ulang data contoh
          </Button>
        </div>
      )}

      {sumberServer && <StatusFiturServer mode={muat?.koneksi?.mode ?? null} />}

      {muat?.galat && <GalatSederhana judul="Gagal memperbarui — menampilkan data terakhir" pesan={muat.galat} onUlang={ulang} />}

      {galatLain && (
        <div role="alert" className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2.5 text-xs text-rose-950">
          <XCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-rose-600" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="font-semibold">{KELAS_GALAT_INFO[galatLain.kelas].judul}</p>
            <p className="text-[11px] tabular-nums">
              {galatLain.kode} · {galatLain.pesan}. {KELAS_GALAT_INFO[galatLain.kelas].saran}
            </p>
          </div>
        </div>
      )}

      {klaim.basi.ya && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
          <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0 text-amber-600" />
          <p className="min-w-0 flex-1 basis-72">
            <span className="font-semibold">Data EHIS berubah sesudah data klaim dikirim.</span>{" "}
            {klaim.basi.alasan ?? "Sumber data klaim berubah."} Final iDRG, INA-CBG, dan final klaim menunggu data dikirim ulang.
          </p>
          {bisaKirimUlang && (
            <Button type="button" size="xs" variant="outline" onClick={() => void kirimUlang()} aria-disabled={kirimUlangProses || undefined} className="bg-white aria-disabled:opacity-70">
              {kirimUlangProses ? <Spinner className="size-3" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
              Kirim ulang data klaim
            </Button>
          )}
        </div>
      )}

      <Tabs value={tab} onValueChange={gantiTab} activationMode="manual" className="gap-4">
        <div className="-mx-4 overflow-x-auto border-b border-slate-200 px-4 [scrollbar-width:none] sm:-mx-5 sm:px-5 [&::-webkit-scrollbar]:hidden">
          <TabsList variant="line" aria-label="Langkah kerja klaim" className="h-9 w-max gap-1">
            {TAB.map((t) => {
              const { label, Ikon } = INFO_TAB[t];
              return (
                <TabsTrigger
                  key={t}
                  value={t}
                  data-tab={t}
                  className={cn(
                    "flex-none gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground",
                    "data-[state=active]:text-teal-800",
                    // Penanda tab aktif = garis bawah dari BORDER pseudo-elemen (tetap tampil di forced-colors),
                    // bukan warna saja.
                    "after:h-0 after:border-b-2 after:border-teal-600 after:bg-transparent",
                  )}
                >
                  <Ikon className="size-3.5" aria-hidden="true" />
                  {label}
                  <Lencana tab={t} klaim={klaim} dirty={t === "idrg" ? idrg.dirty : t === "inacbg" ? inacbg.dirty : false} sisaIm={sisaIm} catatan={muat?.catatan ?? null} berkasKurang={berkasKurang} />
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_23rem]">
          <div className="min-w-0">
            <TabsContent value="idrg" forceMount={terpasang("idrg") || undefined} className="data-[state=inactive]:hidden">
              {terpasang("idrg") && (
                <div className="flex min-w-0 flex-col gap-4">
                  {kartuSitb}
                  <TabIdrg
                    klaim={klaim}
                    draf={idrg}
                    temuan={temuan}
                    izinKoding={izinKodingIdrg}
                    kunciGrouping={kunciGrouping}
                    cariPadanan={sumberServer}
                    modeContoh={modeContoh}
                    aktif={tab === "idrg"}
                    sibukLuar={kirimUlangProses}
                    onKlaim={terapkan}
                    umumkan={umumkan}
                  />
                </div>
              )}
            </TabsContent>
            <TabsContent value="inacbg" forceMount={terpasang("inacbg") || undefined} className="data-[state=inactive]:hidden">
              {terpasang("inacbg") && (
                <div className="flex min-w-0 flex-col gap-4">
                  {kartuSitb}
                  <FinalKlaimKartu
                    klaim={klaim}
                    kunci={kunciFinal}
                    modeContoh={modeContoh}
                    sibukLuar={kirimUlangProses}
                    onKlaim={terapkan}
                    umumkan={umumkan}
                  />
                  <TabInacbg
                    klaim={klaim}
                    draf={inacbg}
                    izinUbah={izinKoding && fiturTersedia("inacbg")}
                    kunciGrouping={kunciGroupingInacbg}
                    modeContoh={modeContoh}
                    aktif={tab === "inacbg"}
                    sibukLuar={kirimUlangProses}
                    onKlaim={terapkan}
                    onKeIdrg={() => bukaTab("idrg")}
                    umumkan={umumkan}
                  />
                </div>
              )}
            </TabsContent>
            <TabsContent value="tarif" forceMount={terpasang("tarif") || undefined} className="data-[state=inactive]:hidden">
              {terpasang("tarif") && <TarifRs klaim={klaim} />}
            </TabsContent>
            <TabsContent value="berkas" forceMount={terpasang("berkas") || undefined} className="data-[state=inactive]:hidden">
              {terpasang("berkas") && (
                <BerkasKlaim
                  klaimId={klaim.id}
                  terkirim={klaim.tahap === "Terkirim"}
                  izinTarik={izinTarikBerkas}
                  izinUbah={izinUbahBerkas}
                  izinHapus={izinHapusBerkas}
                  onKurang={setBerkasKurang}
                  umumkan={umumkan}
                />
              )}
            </TabsContent>
            <TabsContent value="catatan" forceMount={terpasang("catatan") || undefined} className="data-[state=inactive]:hidden">
              {terpasang("catatan") && (
                <CatatanKomentar
                  klaimId={klaim.id}
                  catatan={muat?.catatan ?? null}
                  galat={muat?.galatCatatan ?? null}
                  izinTulis={izinCatatan && fiturTersedia("catatan")}
                  onCatatan={aturCatatan}
                  onMuatUlang={ulang}
                  umumkan={umumkan}
                />
              )}
            </TabsContent>
          </div>

          <aside aria-label="Ringkasan dan kesiapan klaim" className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-1">
            {tab === "idrg" && <PraCekPanel temuan={temuan} adaDx={idrg.draft.dx.length > 0} className="md:self-start" />}
            {(tab === "idrg" || tab === "inacbg") && ringkasTarif}
            {tab !== "catatan" && ringkasCatatan}
            <PanelSamping klaim={klaim} />
          </aside>
        </div>
      </Tabs>

      <p role="status" className="sr-only">
        {umum}
      </p>
    </div>
  );
}
