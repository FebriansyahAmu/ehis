"use client";

// Ruang kerja koding & grouping iDRG (/ehis-eklaim/klaim/[id]) — PRD-EKLAIM §8 C-A06/C-A07/C-A08/C-A19.
// Alur: saran RME → kode iDRG terurut → pra-cek ungroupable → simpan → grouping stage 1 → (top-up stage 2)
// → final iDRG (atau re-edit). Import & grouping INA-CBG = langkah berikutnya (belum di layar ini).
// • Draf koding dipegang di sini: "belum disimpan" = tanda draf ≠ tanda koding tersimpan. Muat ulang tidak
//   menimpa draf yang belum disimpan; sesudah simpan, baris lokal dipertahankan bila isinya sama (fokus
//   & sorotan tidak hilang). Ctrl/⌘+S menyimpan; menutup tab dengan perubahan → peringatan peramban.
// • Hasil aksi async diumumkan lewat satu `role="status"` + toast; kartu hasil disorot sebentar.
// • Grouping stage 1 dengan opsi top-up → dialog top-up terbuka otomatis (keputusan wajib sebelum final).
// • Data klaim basi (data EHIS berubah) → banner + "Kirim ulang data" (final diblokir sampai dikirim ulang).
// • Mode data contoh: semua aksi = simulasi di browser ini (tidak sampai E-Klaim/BPJS).
// Komponen shadcn: Button · Card · Skeleton · Empty · Spinner + kartu/dialog di folder ini.

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, FileSearch, FlaskConical, RefreshCw, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useCan } from "@/components/auth/Can";
import { ApiError } from "@/lib/api/client";
import { aturUlangDataContoh, getKlaim, getKoneksi, groupingKlaim, kirimUlangData, simpanKodingIdrg } from "@/lib/api/eklaim/klaim";
import { praCekIdrg } from "@/lib/eklaim/praCekIdrg";
import type { KlaimDetailDTO, KoneksiDTO } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import PanelSamping from "../klaimDetail/PanelSamping";
import { KELAS_GALAT_INFO, rp } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";
import FinalIdrgDialog from "./FinalIdrgDialog";
import HasilGroupingIdrg from "./HasilGroupingIdrg";
import KepalaRuangKerja from "./KepalaRuangKerja";
import KodingIdrg from "./KodingIdrg";
import { TAHAP_KODING_IDRG, TAHAP_REEDIT_IDRG, draftDari, keInput, tandaDraft, topupMenunggu, type DraftKoding } from "./kodingDraft";
import PilihTopupDialog from "./PilihTopupDialog";
import PraCekPanel from "./PraCekPanel";
import ReeditIdrgDialog from "./ReeditIdrgDialog";

interface Muat {
  kunci: string;
  waktu: number;
  klaim: KlaimDetailDTO | null;
  koneksi: KoneksiDTO | null;
  galat: string | null;
  tidakAda: boolean;
}

interface Draf {
  /** Tanda koding tersimpan yang menjadi dasar draf. */
  dasar: string;
  d: DraftKoding;
}

type Proses = "simpan" | "simpan_grouping" | "grouping" | "kirim_ulang" | null;
type JenisDialog = "topup" | "final" | "reedit" | null;
const SOROT_MS = 2_400;

function Kerangka() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-14 rounded-xl" />
      <Skeleton className="h-36 rounded-xl" />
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

export default function RuangKerjaKlaim({ id }: { id: string }) {
  const can = useCan();
  const izinUbah = can("billing.klaim", "update");

  const [putaran, setPutaran] = useState(0);
  const [muat, setMuat] = useState<Muat | null>(null);
  const [draf, setDraf] = useState<Draf | null>(null);
  const [proses, setProses] = useState<Proses>(null);
  const [dialog, setDialog] = useState<JenisDialog>(null);
  const [sorot, setSorot] = useState<{ jenis: "grouping" | "final"; ke: number } | null>(null);
  const [umum, setUmum] = useState("");

  const kunci = `${id}|${putaran}`;
  const memuat = muat?.kunci !== kunci;
  const ulang = useCallback(() => setPutaran((n) => n + 1), []);

  useEffect(() => {
    const ac = new AbortController();
    const k = `${id}|${putaran}`;
    void Promise.allSettled([getKlaim(id, ac.signal), getKoneksi(ac.signal)]).then(([klaim, koneksi]) => {
      if (ac.signal.aborted) return;
      const tidakAda = klaim.status === "rejected" && klaim.reason instanceof ApiError && klaim.reason.status === 404;
      setMuat((p) => ({
        kunci: k,
        waktu: Date.now(),
        klaim: klaim.status === "fulfilled" ? klaim.value : tidakAda ? null : (p?.klaim ?? null),
        koneksi: koneksi.status === "fulfilled" ? koneksi.value : (p?.koneksi ?? null),
        galat: klaim.status === "rejected" && !tidakAda ? pesanGalat(klaim.reason) : null,
        tidakAda,
      }));
      if (klaim.status === "fulfilled") {
        const server = draftDari(klaim.value);
        const tanda = tandaDraft(server);
        // Draf yang belum disimpan TIDAK ditimpa muat ulang.
        setDraf((p) => (p && tandaDraft(p.d) !== p.dasar ? p : { dasar: tanda, d: server }));
      }
    });
    return () => ac.abort();
  }, [id, putaran]);

  useEffect(() => {
    if (!sorot) return;
    const t = window.setTimeout(() => setSorot(null), SOROT_MS);
    return () => window.clearTimeout(t);
  }, [sorot]);

  const klaim = muat?.klaim ?? null;
  const modeContoh = muat?.koneksi?.mode === "mock";
  const dirty = draf !== null && tandaDraft(draf.d) !== draf.dasar;
  const tahapKoding = klaim !== null && TAHAP_KODING_IDRG.includes(klaim.tahap);
  const bolehUbahKoding = izinUbah && tahapKoding;

  /** Terapkan klaim hasil aksi: baris draf lokal dipertahankan bila isinya sama dengan yang tersimpan. */
  const terapkan = (k: KlaimDetailDTO) => {
    setMuat((p) => (p ? { ...p, klaim: k, galat: null, waktu: Date.now() } : p));
    const server = draftDari(k);
    const tanda = tandaDraft(server);
    setDraf((p) => (p && tandaDraft(p.d) === tanda ? { dasar: tanda, d: p.d } : { dasar: tanda, d: server }));
  };

  const umumkan = (teks: string) => setUmum((p) => (p === teks ? `${teks} ` : teks));
  const tandai = (jenis: "grouping" | "final") => setSorot((p) => ({ jenis, ke: (p?.ke ?? 0) + 1 }));

  const setelahGrouping = (k: KlaimDetailDTO) => {
    tandai("grouping");
    const h = k.idrg;
    if (!h) return;
    if (!h.valid) {
      toast.error("Hasil iDRG tidak bisa di-grouping", `${h.kode} — perbaiki koding sesuai saran, lalu grouping ulang`);
      umumkan(`Grouping selesai: ${h.kode}, tidak bisa di-grouping`);
    } else if (topupMenunggu(k)) {
      toast.info("Grouping selesai — ada opsi top-up", `${h.kode} · ${rp(h.tarif)}. Putuskan top-up sebelum final.`);
      umumkan(`Grouping selesai: ${h.kode}, ${rp(h.tarif)}. Ada opsi top-up.`);
      setDialog("topup");
    } else {
      toast.success("Grouping iDRG selesai", `${h.kode} · ${rp(h.tarif)}`);
      umumkan(`Grouping selesai: ${h.kode}, ${rp(h.tarif)}`);
    }
  };

  const simpan = async (lanjutGrouping: boolean) => {
    if (!klaim || !draf || proses || !bolehUbahKoding) return;
    if (lanjutGrouping && draf.d.dx.length === 0) return;
    setProses(lanjutGrouping ? "simpan_grouping" : "simpan");
    try {
      let k = await simpanKodingIdrg(klaim.id, keInput(draf.d, klaim.version));
      terapkan(k);
      if (lanjutGrouping) {
        k = await groupingKlaim(k.id, { sistem: "idrg", stage: 1, pilihan: [], expectedVersion: k.version });
        terapkan(k);
        setelahGrouping(k);
      } else {
        const gugur = klaim.tahap === "IdrgGrouped" && k.tahap === "Draft";
        toast.success("Koding iDRG disimpan", gugur ? "Koding berubah — hasil grouping sebelumnya gugur, jalankan grouping lagi" : `${draf.d.dx.length} diagnosa · ${draf.d.px.length} prosedur`);
        umumkan("Koding iDRG disimpan");
      }
    } catch (e) {
      toast.error(lanjutGrouping ? "Simpan & grouping gagal" : "Koding gagal disimpan", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  const grouping = async () => {
    if (!klaim || proses) return;
    setProses("grouping");
    try {
      const k = await groupingKlaim(klaim.id, { sistem: "idrg", stage: 1, pilihan: [], expectedVersion: klaim.version });
      terapkan(k);
      setelahGrouping(k);
    } catch (e) {
      toast.error("Grouping iDRG gagal", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  const kirimUlang = async () => {
    if (!klaim || proses) return;
    setProses("kirim_ulang");
    try {
      terapkan(await kirimUlangData(klaim.id, klaim.version));
      toast.success("Data klaim dikirim ulang", "Data terbaru dari EHIS sudah ada di E-Klaim");
    } catch (e) {
      toast.error("Data klaim gagal dikirim ulang", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  const aturUlang = async () => {
    await aturUlangDataContoh();
    setDraf(null);
    toast.info("Data contoh dikembalikan ke awal");
    ulang();
  };

  // Ctrl/⌘+S = simpan koding (referensi terbaru lewat ref — pendengar dipasang sekali).
  const simpanRef = useRef<() => void>(() => {});
  useEffect(() => {
    simpanRef.current = () => {
      if (dirty) void simpan(false);
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        simpanRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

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

  if (!klaim || !draf) {
    return (
      <div data-accent="teal" aria-busy={!muat?.galat || undefined} className="flex flex-col gap-4 p-4 sm:p-5">
        {muat?.galat ? <GalatSederhana judul="Klaim gagal dimuat" pesan={muat.galat} onUlang={ulang} /> : <Kerangka />}
      </div>
    );
  }

  const temuan = draf.d.dx.length > 0 ? praCekIdrg({ dx: draf.d.dx.map((b) => b.kode), px: draf.d.px.map((b) => b.kode), gender: klaim.pasien.gender, umurTahun: klaim.pasien.umurTahun }) : [];
  const alasanKunci = !izinUbah
    ? "Tanpa izin mengubah klaim — koding hanya bisa dilihat."
    : TAHAP_REEDIT_IDRG.includes(klaim.tahap)
      ? "iDRG sudah final — koding terkunci. Re-edit iDRG (kartu di atas) untuk mengubah koding."
      : !tahapKoding
        ? "Klaim sudah final — koding terkunci."
        : null;
  const galatLain = klaim.galat && klaim.galat.kelas !== "grouping" ? klaim.galat : null;

  return (
    <div data-accent="teal" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <KepalaRuangKerja klaim={klaim} waktuMuat={muat?.waktu ?? 0} memuat={memuat} onMuatUlang={ulang} />

      {modeContoh && (
        <div role="note" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-950">
          <FlaskConical aria-hidden="true" className="size-3.5 shrink-0 text-sky-700" />
          <p className="min-w-0 flex-1 basis-72">
            <span className="font-semibold">Simulasi.</span> Server E-Klaim belum tersambung — pencarian kode, grouper, top-up,
            dan final memakai data contoh di browser ini. Kode DRG &amp; tarif hanya ilustrasi.
          </p>
          <Button variant="ghost" size="xs" onClick={() => void aturUlang()} className="text-sky-900 hover:bg-sky-100">
            <RotateCcw aria-hidden="true" />
            Atur ulang data contoh
          </Button>
        </div>
      )}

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
            {klaim.basi.alasan ?? "Sumber data klaim berubah."} Final iDRG menunggu data dikirim ulang.
          </p>
          {izinUbah && TAHAP_KODING_IDRG.concat(TAHAP_REEDIT_IDRG).includes(klaim.tahap) && (
            <Button type="button" size="xs" variant="outline" onClick={() => void kirimUlang()} aria-disabled={proses !== null || undefined} className="bg-white aria-disabled:opacity-70">
              {proses === "kirim_ulang" ? <Spinner className="size-3" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
              Kirim ulang data klaim
            </Button>
          )}
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <HasilGroupingIdrg
            klaim={klaim}
            dirty={dirty}
            temuan={temuan}
            izinUbah={izinUbah}
            proses={proses}
            sorot={sorot?.jenis ?? null}
            onGrouping={() => void grouping()}
            onTopup={() => setDialog("topup")}
            onFinal={() => setDialog("final")}
            onReedit={() => setDialog("reedit")}
          />
          <KodingIdrg
            klaim={klaim}
            draft={draf.d}
            dirty={dirty}
            bolehUbah={bolehUbahKoding}
            alasanKunci={alasanKunci}
            temuan={temuan}
            proses={proses === "simpan" || proses === "simpan_grouping" ? proses : null}
            onDraft={(d) => setDraf((p) => (p ? { ...p, d } : p))}
            onSimpan={() => void simpan(false)}
            onSimpanGrouping={() => void simpan(true)}
            onBatalkan={() => {
              setDraf({ dasar: tandaDraft(draftDari(klaim)), d: draftDari(klaim) });
              umumkan("Perubahan koding dibatalkan");
            }}
          />
        </div>
        <aside aria-label="Pemeriksaan dan kesiapan klaim" className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-1">
          <PraCekPanel temuan={temuan} adaDx={draf.d.dx.length > 0} className="md:self-start" />
          <PanelSamping klaim={klaim} />
        </aside>
      </div>

      <p role="status" className="sr-only">
        {umum}
      </p>

      <PilihTopupDialog
        klaim={dialog === "topup" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k, pilihan) => {
          setDialog(null);
          terapkan(k);
          tandai("grouping");
          const t = k.idrg ? rp(k.idrg.tarif) : "";
          toast.success(pilihan.length ? "Top-up disimpan" : "Semua top-up ditolak", `Tarif iDRG kini ${t}`);
          umumkan(`Keputusan top-up disimpan. Tarif iDRG ${t}`);
        }}
      />
      <FinalIdrgDialog
        klaim={dialog === "final" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k) => {
          setDialog(null);
          terapkan(k);
          tandai("final");
          toast.success("iDRG final", `${k.idrg?.kode ?? ""} terkunci — lanjut import ke INA-CBG`);
          umumkan("iDRG final, koding terkunci");
        }}
      />
      <ReeditIdrgDialog
        klaim={dialog === "reedit" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k) => {
          setDialog(null);
          terapkan(k);
          toast.info("iDRG dibuka kembali", "Ubah koding, grouping ulang, lalu final iDRG lagi");
          umumkan("iDRG dibuka kembali, koding bisa diubah");
        }}
      />
    </div>
  );
}
