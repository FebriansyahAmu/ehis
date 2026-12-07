"use client";

// Klaim JKN (/ehis-eklaim/klaim) — worklist alur E-Klaim 5.10 (PRD-EKLAIM-INTEGRASI §8–9, C-A01/C-A02).
// • Ringkasan alur (ubin = pintasan saringan): Belum diklaim → iDRG → INA-CBG → Siap kirim → Terkirim
//   + Perlu tindakan.
// • Tab "Belum diklaim" (kandidat + kesiapan + tenggat) | "Klaim" (pipeline + status BPJS). Radix Tabs
//   aktivasi manual karena memilih tab mengubah URL (history.replaceState — riwayat tidak bertambah).
// • Klik klaim → Sheet ringkasan (alur, hasil grouping, kesiapan, aksi). Aksi per klaim: kirim ulang data &
//   tarik dari E-Klaim langsung (toast), kirim / catat status BPJS / hapus lewat dialog konfirmasi.
// • Periode layanan (C-A24): kedua daftar disaring SERVER per bulan tanggal pulang (`?bulan=YYYY-MM|semua`).
//   Bawaan = bulan yang sedang diajukan (tgl 1–10 → bulan lalu); tautan masuk ber-`pasien`/`kunjungan`/
//   `kelompok` → semua bulan agar tidak ada yang tersembunyi. Memilih bulan melepas saringan kunjungan.
// • URL: `?tab=kandidat|klaim` · `?kelompok=tindakan|idrg|inacbg|final|terkirim` · `?klaim=<id>` (Sheet) ·
//   `?pasien=<No. RM>` mengisi pencarian · `?kunjungan=<id>` menyaring ke satu kunjungan (chip yang bisa
//   dihapus) dan membuka tab tempat kunjungan itu berada. `?penjamin=` (Master Penjamin) diabaikan.
// • Antrean kirim (EG-33): kartu muncul bila ada klaim menunggu/ditahan/hasil 24 jam; kirim banyak = antrean server.
// • Galat muat: data terakhir tetap tampil + "Coba lagi"; muat ulang otomatis saat tab peramban kembali
//   terlihat setelah > 1 menit. Waktu relatif disegarkan tiap menit.
// • Data dari BFF /api/v1/eklaim/* (konektor mock/dev/prod di server). NEXT_PUBLIC_EKLAIM_SUMBER=contoh →
//   simulasi di browser ini ("Atur ulang" mengembalikan data contoh ke awal). Konektor tiruan server diberi
//   catatan tersendiri: data EHIS nyata, panggilan E-Klaim ditiru.
// Komponen shadcn: Tabs · Button · Card · Badge · Dialog · Sheet · DropdownMenu.

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ClipboardCheck, FileClock, FolderOpen, FlaskConical, RotateCcw, RotateCw, Settings2, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCan } from "@/components/auth/Can";
import { useSkeletonDelay } from "@/components/master/shared";
import { aturUlangDataContoh, getKoneksi, getPeriode, kirimUlangData, listKandidat, listKlaim, tarikDariEklaim } from "@/lib/api/eklaim/klaim";
import { bulanPengajuan, isBulan } from "@/lib/eklaim/periode";
import type { KandidatDTO, KlaimDetailDTO, KlaimListItemDTO, KoneksiDTO, PeriodeDTO, StatusBpjs } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { STATUS_BPJS_INFO, angka, fmtJam, labelBulan, perluTindakan, type SaringKelompok } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";
import type { IzinAksi, JenisAksi } from "./AksiKlaim";
import AntreanKirim from "./AntreanKirim";
import BuatKlaimDialog from "./BuatKlaimDialog";
import HapusKlaimDialog from "./HapusKlaimDialog";
import KirimKlaimDialog, { type HasilKirim } from "./KirimKlaimDialog";
import PanelKandidat from "./PanelKandidat";
import PanelKlaim from "./PanelKlaim";
import PeriodeKlaim from "./PeriodeKlaim";
import PratinjauKlaim from "./PratinjauKlaim";
import RingkasanAlur, { type PilihanAlur } from "./RingkasanAlur";
import StatusBpjsDialog from "./StatusBpjsDialog";

type TabDaftar = "kandidat" | "klaim";
const isTab = (v: unknown): v is TabDaftar => v === "kandidat" || v === "klaim";
const KELOMPOK: readonly SaringKelompok[] = ["semua", "tindakan", "idrg", "inacbg", "final", "terkirim"];
const isKelompok = (v: unknown): v is SaringKelompok => KELOMPOK.includes(v as SaringKelompok);
const BASI_MS = 60_000;
const SOROT_MS = 4_000;

interface Hasil {
  /** Putaran muat + saringan kunjungan + bulan yang menghasilkan data ini (memuat = kunci ≠ kunci sekarang). */
  kunci: string;
  waktu: number;
  kandidat: KandidatDTO[] | null;
  klaim: KlaimListItemDTO[] | null;
  koneksi: KoneksiDTO | null;
  galat: string | null;
}

interface HasilPeriode {
  putaran: number;
  data: PeriodeDTO | null;
  galat: string | null;
}

type DialogAksi =
  | { jenis: "kirim"; daftar: KlaimListItemDTO[] }
  | { jenis: "status"; klaim: KlaimListItemDTO }
  | { jenis: "hapus"; klaim: KlaimListItemDTO };

export default function DaftarKlaimPage({
  tabAwal,
  kelompokAwal,
  klaimAwal,
  pasienAwal,
  kunjunganAwal,
  bulanAwal,
  hariIni,
}: {
  tabAwal?: string;
  kelompokAwal?: string;
  klaimAwal?: string;
  pasienAwal?: string;
  kunjunganAwal?: string;
  bulanAwal?: string;
  /** Hari ini kalender RS ("YYYY-MM-DD"), dari server — dasar periode bawaan. */
  hariIni: string;
}) {
  const tunda = useSkeletonDelay(400);
  const can = useCan();
  const bolehBuat = can("eklaim.koding", "create");
  const izin: IzinAksi = {
    kirimUlang: can("eklaim.koding", "update"),
    status: can("eklaim.monitor", "update"),
    hapus: can("eklaim.final", "update"),
    kirim: can("eklaim.kirim", "create"),
  };

  const kelompokValid = isKelompok(kelompokAwal) ? kelompokAwal : null;
  const [tab, setTab] = useState<TabDaftar>(isTab(tabAwal) ? tabAwal : kelompokValid && kelompokValid !== "semua" ? "klaim" : "kandidat");
  const [kelompok, setKelompok] = useState<SaringKelompok>(kelompokValid ?? "semua");
  const [kunjungan, setKunjungan] = useState<string | null>(kunjunganAwal?.trim() || null);
  // Tautan masuk yang menunjuk data tertentu → semua bulan, agar tidak tersembunyi di bulan lain.
  const [bulan, setBulan] = useState(() => {
    if (bulanAwal === "semua" || isBulan(bulanAwal)) return bulanAwal;
    const tautanMasuk = !!(pasienAwal?.trim() || kunjunganAwal?.trim() || (kelompokValid && kelompokValid !== "semua"));
    return tautanMasuk ? "semua" : bulanPengajuan(hariIni);
  });
  const [pratinjau, setPratinjau] = useState<string | null>(klaimAwal?.trim() || null);
  const [putaran, setPutaran] = useState(0);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [periode, setPeriode] = useState<HasilPeriode | null>(null);
  const [tik, setTik] = useState(0);
  const [dipilih, setDipilih] = useState<KandidatDTO | null>(null);
  const [dialog, setDialog] = useState<DialogAksi | null>(null);
  const [sibuk, setSibuk] = useState<{ id: string; aksi: JenisAksi } | null>(null);
  // `ke` naik tiap penandaan — menandai klaim yang sama lagi memulai ulang timer sorotan.
  const [sorot, setSorot] = useState<{ id: string; ke: number } | null>(null);

  const waktuRef = useRef(0);
  const tabDipilihPengguna = useRef(isTab(tabAwal) || kelompokValid !== null);
  const kunci = `${putaran}|${kunjungan ?? ""}|${bulan}`;
  const memuat = hasil?.kunci !== kunci;
  const ulang = useCallback(() => setPutaran((n) => n + 1), []);

  useEffect(() => {
    const ac = new AbortController();
    // Saringan kunjungan menang atas bulan (server juga mengabaikan bulan bila ada kunjunganId).
    const q = kunjungan ? { kunjunganId: kunjungan } : bulan !== "semua" ? { bulan } : {};
    void Promise.allSettled([listKandidat(q, ac.signal), listKlaim(q, ac.signal), getKoneksi(ac.signal)]).then(
      ([kandidat, klaim, koneksi]) => {
        if (ac.signal.aborted) return;
        const gagal = kandidat.status === "rejected" ? kandidat : klaim.status === "rejected" ? klaim : null;
        const waktu = Date.now();
        waktuRef.current = waktu;
        setHasil((p) => ({
          kunci: `${putaran}|${kunjungan ?? ""}|${bulan}`,
          waktu,
          kandidat: kandidat.status === "fulfilled" ? kandidat.value : (p?.kandidat ?? null),
          klaim: klaim.status === "fulfilled" ? klaim.value : (p?.klaim ?? null),
          koneksi: koneksi.status === "fulfilled" ? koneksi.value : (p?.koneksi ?? null),
          galat: gagal ? pesanGalat(gagal.reason) : null,
        }));
        // Tautan `?kunjungan=` tanpa `?tab=`: buka tab tempat kunjungan itu berada.
        if (kunjungan && !tabDipilihPengguna.current && kandidat.status === "fulfilled" && klaim.status === "fulfilled") {
          if (kandidat.value.length === 0 && klaim.value.length > 0) setTab("klaim");
        }
      },
    );
    return () => ac.abort();
  }, [putaran, kunjungan, bulan]);

  // Ringkasan per bulan (C-A24) dimuat terpisah: tidak bergantung bulan terpilih, hanya putaran muat ulang.
  useEffect(() => {
    const ac = new AbortController();
    getPeriode(ac.signal).then(
      (data) => {
        if (!ac.signal.aborted) setPeriode({ putaran, data, galat: null });
      },
      (e: unknown) => {
        if (!ac.signal.aborted) setPeriode((p) => ({ putaran, data: p?.data ?? null, galat: pesanGalat(e) }));
      },
    );
    return () => ac.abort();
  }, [putaran]);

  useEffect(() => {
    const onTerlihat = () => {
      if (document.visibilityState !== "visible") return;
      if (waktuRef.current > 0 && Date.now() - waktuRef.current > BASI_MS) ulang();
    };
    document.addEventListener("visibilitychange", onTerlihat);
    // Segarkan waktu relatif ("5 menit lalu") tiap menit tanpa memuat ulang data.
    const t = window.setInterval(() => setTik(Date.now()), 60_000);
    return () => {
      document.removeEventListener("visibilitychange", onTerlihat);
      window.clearInterval(t);
    };
  }, [ulang]);

  // Sorotan baris yang baru diubah hilang sendiri sesudah beberapa detik.
  useEffect(() => {
    if (!sorot) return;
    const t = window.setTimeout(() => setSorot(null), SOROT_MS);
    return () => window.clearTimeout(t);
  }, [sorot]);

  // URL disinkronkan — riwayat diganti, bukan ditambah.
  useEffect(() => {
    const url = new URL(window.location.href);
    const set = (k: string, v: string | null) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k));
    set("tab", tab);
    set("kelompok", tab === "klaim" && kelompok !== "semua" ? kelompok : null);
    set("klaim", pratinjau);
    set("kunjungan", kunjungan);
    set("bulan", kunjungan ? null : bulan);
    url.searchParams.delete("penjamin");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [tab, kelompok, pratinjau, kunjungan, bulan]);

  const tandai = (id: string) => setSorot((p) => ({ id, ke: (p?.ke ?? 0) + 1 }));

  const pilihBulan = (v: string) => {
    setBulan(v);
    setKunjungan(null);
  };
  // Keadaan kosong/pencarian kosong di panel menawarkan "semua bulan" saat daftar disaring satu bulan.
  const periodePanel = !kunjungan && isBulan(bulan) ? { label: labelBulan(bulan), onSemua: () => pilihBulan("semua") } : null;

  const gantiTab = (v: string) => {
    if (!isTab(v)) return;
    tabDipilihPengguna.current = true;
    setTab(v);
  };

  const pilihAlur = (p: PilihanAlur) => {
    tabDipilihPengguna.current = true;
    setTab(p.tab);
    if (p.tab === "klaim") setKelompok(p.kelompok);
  };

  const berhasilDibuat = (k: KlaimDetailDTO) => {
    setDipilih(null);
    toast.success("Klaim dibuat", `${k.pasien.nama} · SEP ${k.noSep}. Lanjutkan koding & grouping iDRG.`);
    tabDipilihPengguna.current = true;
    setTab("klaim");
    setKelompok("semua");
    tandai(k.id);
    ulang();
  };

  const jalankan = async (aksi: JenisAksi, k: KlaimListItemDTO) => {
    if (aksi === "kirim") return setDialog({ jenis: "kirim", daftar: [k] });
    if (aksi === "status") return setDialog({ jenis: "status", klaim: k });
    if (aksi === "hapus") return setDialog({ jenis: "hapus", klaim: k });
    if (sibuk) return;
    setSibuk({ id: k.id, aksi });
    try {
      if (aksi === "kirim_ulang") {
        await kirimUlangData(k.id, k.version);
        toast.success("Data klaim dikirim ulang", `${k.pasien.nama} · data terbaru dari EHIS sudah ada di E-Klaim`);
      } else {
        const r = await tarikDariEklaim(k.id);
        toast.success(
          "Data klaim ditarik dari E-Klaim",
          r.berubah ? `${k.pasien.nama} · ada perubahan dari aplikasi E-Klaim` : `${k.pasien.nama} · sama dengan data di EHIS`,
        );
      }
      tandai(k.id);
    } catch (e) {
      toast.error(aksi === "kirim_ulang" ? "Data klaim gagal dikirim ulang" : "Gagal menarik data dari E-Klaim", pesanGalat(e));
    } finally {
      setSibuk(null);
      ulang();
    }
  };

  const terkirim = ({ terkirim: ok, antre }: HasilKirim) => {
    const hanyaAntre = antre.filter((id) => !ok.includes(id));
    if (ok.length > 0 && hanyaAntre.length === 0) {
      toast.success(ok.length > 1 ? `${angka(ok.length)} klaim terkirim` : "Klaim terkirim", "Status verifikasi BPJS dipantau di kelompok Terkirim");
    } else if (antre.length > 0) {
      toast.info(
        antre.length > 1 ? `${angka(antre.length)} klaim masuk antrean kirim` : "Klaim masuk antrean kirim",
        "Dikirim otomatis di latar — pantau di kartu Antrean kirim",
      );
    }
    const pertama = ok[0] ?? antre[0];
    if (pertama) tandai(pertama);
    ulang();
  };

  const statusDicatat = (k: KlaimListItemDTO, s: StatusBpjs) => {
    setDialog(null);
    toast.success("Status BPJS dicatat", `${k.pasien.nama} · ${STATUS_BPJS_INFO[s].label}`);
    tandai(k.id);
    ulang();
  };

  const dihapus = (k: KlaimListItemDTO) => {
    setDialog(null);
    if (pratinjau === k.id) setPratinjau(null);
    toast.success("Klaim dihapus", `${k.pasien.nama} kembali ke daftar Belum diklaim`);
    ulang();
  };

  const aturUlang = async () => {
    await aturUlangDataContoh();
    setPratinjau(null);
    setSorot(null);
    toast.info("Data contoh dikembalikan ke awal");
    ulang();
  };

  const kandidat = hasil?.kandidat ?? null;
  const klaim = hasil?.klaim ?? null;
  const koneksi = hasil?.koneksi ?? null;
  const galat = hasil?.galat ?? null;
  const waktu = hasil?.waktu ?? 0;
  const sekarang = Math.max(tik, waktu);
  // Simulasi browser (tanpa database) ≠ konektor tiruan server (data EHIS nyata, ws.php ditiru di server).
  const modeContoh = koneksi?.sumber === "contoh";
  const konektorTiruan = koneksi?.sumber === "server" && koneksi.mode === "mock";
  // Masalah konektor yang membuat aksi E-Klaim gagal — ditampilkan sebelum koder menekan tombol (EG-19).
  const masalahKonektor =
    koneksi?.sumber !== "server"
      ? null
      : koneksi.status === "belum_dikonfigurasi"
        ? "Koneksi E-Klaim belum dikonfigurasi — klaim belum bisa dibuat, di-grouping, atau dikirim."
        : koneksi.status === "terputus"
          ? "Server E-Klaim tidak terjangkau pada uji terakhir — aksi ke E-Klaim bisa gagal sampai koneksi pulih."
          : !koneksi.kodeTarifAda
            ? "Kode tarif RS belum diatur — E-Klaim menolak grouping klaim (E2014)."
            : null;
  const nTindakan = klaim ? klaim.filter(perluTindakan).length : 0;
  const qAwal = pasienAwal?.trim() ?? "";

  return (
    <div data-accent="teal" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
          <ClipboardCheck className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Klaim JKN</h1>
          <p className="text-xs text-muted-foreground">
            Kunjungan ber-SEP diklaim lewat E-Klaim: koding &amp; grouping iDRG, import ke INA-CBG, final, lalu kirim
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {waktu > 0 && (
              <>
                Diperbarui <time dateTime={new Date(waktu).toISOString()}>{fmtJam(new Date(waktu))}</time>
              </>
            )}
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => !memuat && ulang()}
            aria-disabled={memuat}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> daftar klaim</span>
          </Button>
        </div>
      </header>

      {modeContoh && (
        <div role="note" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-950">
          <FlaskConical aria-hidden="true" className="size-3.5 shrink-0 text-sky-700" />
          <p className="min-w-0 flex-1 basis-72">
            <span className="font-semibold">Simulasi.</span> Server E-Klaim belum tersambung — daftar dan semua aksi (buat,
            kirim, catat status, hapus) memakai data contoh di browser ini, tidak sampai ke E-Klaim maupun BPJS.
          </p>
          <Button variant="ghost" size="xs" onClick={() => void aturUlang()} className="text-sky-900 hover:bg-sky-100">
            <RotateCcw aria-hidden="true" />
            Atur ulang data contoh
          </Button>
        </div>
      )}

      {konektorTiruan && (
        <div role="note" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-950">
          <FlaskConical aria-hidden="true" className="size-3.5 shrink-0 text-sky-700" />
          <p className="min-w-0 flex-1 basis-72">
            <span className="font-semibold">Konektor tiruan.</span> Kunjungan, SEP, dan tagihan diambil dari EHIS dan klaim
            tersimpan di database, tetapi panggilan ke E-Klaim dijawab server tiruan — belum sampai ke E-Klaim maupun BPJS.
          </p>
        </div>
      )}

      {masalahKonektor && (
        <div role="note" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0 text-amber-700" />
          <p className="min-w-0 flex-1 basis-72">
            {masalahKonektor}
            {!can("eklaim.konfigurasi", "read") && " Hubungi admin E-Klaim."}
          </p>
          {can("eklaim.konfigurasi", "read") && (
            <Button asChild variant="ghost" size="xs" className="text-amber-950 hover:bg-amber-100">
              <Link href="/ehis-eklaim/konfigurasi">
                <Settings2 aria-hidden="true" />
                Buka konfigurasi
              </Link>
            </Button>
          )}
        </div>
      )}

      {kunjungan && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">Disaring untuk satu kunjungan dari rekam medis.</span>
          <Button variant="ghost" size="xs" onClick={() => setKunjungan(null)} className="text-teal-800">
            <X aria-hidden="true" />
            Tampilkan semua kunjungan
          </Button>
        </div>
      )}

      {galat && (
        <GalatSederhana
          judul={kandidat || klaim ? "Gagal memperbarui — menampilkan data terakhir" : "Daftar klaim gagal dimuat"}
          pesan={galat}
          onUlang={ulang}
        />
      )}

      <PeriodeKlaim
        periode={periode?.data ?? null}
        galatPeriode={periode?.galat ?? null}
        hariIni={hariIni}
        nilai={kunjungan ? "semua" : bulan}
        kandidat={kandidat}
        klaim={klaim}
        memuatDaftar={memuat}
        onPilih={pilihBulan}
        onUlang={ulang}
      />

      <RingkasanAlur kandidat={kandidat} klaim={klaim} tab={tab} kelompok={kelompok} onPilih={pilihAlur} />

      <AntreanKirim versi={putaran} sekarang={sekarang} bolehKirim={izin.kirim} onBerubah={ulang} onLihat={setPratinjau} />

      <Tabs value={tab} onValueChange={gantiTab} activationMode="manual" className="gap-4">
        <div className="-mb-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsList variant="line" aria-label="Daftar klaim" className="w-max gap-1">
            {(
              [
                ["kandidat", "Belum diklaim", FileClock, kandidat?.length ?? null],
                ["klaim", "Klaim", FolderOpen, klaim?.length ?? null],
              ] as const
            ).map(([k, label, Ikon, n]) => (
              <TabsTrigger
                key={k}
                value={k}
                className={cn(
                  "flex-none px-2.5 text-xs text-muted-foreground hover:text-foreground",
                  "data-[state=active]:text-teal-800",
                  // Penanda tab aktif = garis bawah dari BORDER pseudo-elemen (tetap terlihat di forced-colors).
                  "after:h-0 after:border-b-2 after:border-teal-600 after:bg-transparent",
                )}
              >
                <Ikon className="size-3.5" aria-hidden="true" />
                {label}
                {n !== null && <span className="tabular-nums opacity-70">{angka(n)}</span>}
                {k === "klaim" && nTindakan > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800 tabular-nums">
                    {angka(nTindakan)}
                    <span className="sr-only"> perlu tindakan</span>
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="kandidat" forceMount className="data-[state=inactive]:hidden">
          <PanelKandidat
            siap={tunda && kandidat !== null}
            items={kandidat ?? []}
            qAwal={qAwal}
            periode={periodePanel}
            bolehBuat={bolehBuat}
            onBuat={setDipilih}
          />
        </TabsContent>
        <TabsContent value="klaim" forceMount className="data-[state=inactive]:hidden">
          <PanelKlaim
            siap={tunda && klaim !== null}
            items={klaim ?? []}
            qAwal={qAwal}
            periode={periodePanel}
            sekarang={sekarang}
            kelompok={kelompok}
            onKelompok={setKelompok}
            izin={izin}
            sibuk={sibuk}
            sorot={sorot?.id ?? null}
            onLihat={(k) => setPratinjau(k.id)}
            onAksi={(a, k) => void jalankan(a, k)}
            onKirimSemua={(rows) => setDialog({ jenis: "kirim", daftar: rows })}
          />
        </TabsContent>
      </Tabs>

      <PratinjauKlaim
        id={pratinjau}
        versi={putaran}
        sekarang={sekarang}
        izin={izin}
        sibuk={sibuk && sibuk.id === pratinjau ? sibuk.aksi : null}
        onTutup={() => setPratinjau(null)}
        onAksi={(a, k) => void jalankan(a, k)}
      />

      <BuatKlaimDialog kandidat={dipilih} modeContoh={modeContoh} onTutup={() => setDipilih(null)} onBerhasil={berhasilDibuat} />
      <KirimKlaimDialog
        daftar={dialog?.jenis === "kirim" ? dialog.daftar : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onTerkirim={terkirim}
      />
      <StatusBpjsDialog
        klaim={dialog?.jenis === "status" ? dialog.klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={statusDicatat}
      />
      <HapusKlaimDialog
        klaim={dialog?.jenis === "hapus" ? dialog.klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={dihapus}
      />
    </div>
  );
}
