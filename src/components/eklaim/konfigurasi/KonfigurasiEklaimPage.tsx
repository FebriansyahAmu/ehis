"use client";

// Halaman Konfigurasi E-Klaim (C-A22 · EG-19): status koneksi + uji (C-A21), kode tarif RS, server ws.php & kunci
// (tulis-saja), bulan wajib RME. Satu <form noValidate> — validasi milik halaman (pesan bahasa awam):
// • galat tampil sesudah interaksi (blur pada isian yang berubah) atau saat Simpan; Simpan gagal → fokus ke isian
//   salah pertama + pengumuman live region;
// • hanya field yang berubah dikirim + token `versi` (409 = admin lain sudah mengubah → Muat ulang);
// • perubahan berdampak pada klaim lama (kode tarif saat ada klaim terdampak · alamat server) lewat dialog konfirmasi;
// • alamat/kunci diganti → uji koneksi otomatis sesudah tersimpan; Ctrl/⌘+S menyimpan; beforeunload saat ada draf.
// Tata letak lebar penuh: kartu status koneksi di atas, lalu grid isian (kode tarif · server · bulan RME) + kolom
// samping lengket (Kesiapan klaim · Perubahan). Butir Kesiapan menggulir halus ke isiannya, lalu memindah fokus
// (preventScroll) dan menyorot kartunya sebentar.
// Tanpa izin ubah (`eklaim.konfigurasi:update`) → hanya-baca. Komponen shadcn: Button · Skeleton (+ kartu anak).

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCw, Save, Settings2, ShieldAlert, TriangleAlert, Undo2 } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api/client";
import { getKonfigurasi, simpanKonfigurasi, ujiKoneksi } from "@/lib/api/eklaim/klaim";
import { getRsProfil } from "@/lib/api/master/profilRs";
import type { KonfigurasiEklaimDTO, SimpanKonfigurasiInput } from "@/lib/schemas/eklaim/klaimInput";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, waktu } from "../shared/klaimLabel";
import { GalatSederhana, pesanGalat } from "../shared/klaimUi";
import BulanRmeKartu from "./BulanRmeKartu";
import KebijakanHcuKartu from "./KebijakanHcuKartu";
import { BAGIAN } from "./KepalaKartu";
import KesiapanPanel, { type TujuanLompat } from "./KesiapanPanel";
import KodeTarifKartu, { type ProfilRsRingkas } from "./KodeTarifKartu";
import KonfirmasiSimpanDialog from "./KonfirmasiSimpanDialog";
import KoneksiServerKartu from "./KoneksiServerKartu";
import PerubahanPanel from "./PerubahanPanel";
import StatusKoneksiKartu from "./StatusKoneksiKartu";
import { bangunPerubahan, cekSemua, drafDari, isianBerubah, type DrafKonfigurasi, type IsianKonfigurasi } from "./konfigurasiForm";

const URUT_ISIAN = ["url", "kunci", "bulan"] as const;

const BAGIAN_TUJUAN: Record<TujuanLompat, string> = {
  koneksi: BAGIAN.koneksi,
  url: BAGIAN.server,
  kunci: BAGIAN.server,
  kodeTarif: BAGIAN.kodeTarif,
  bulan: BAGIAN.bulan,
};

export default function KonfigurasiEklaimPage() {
  const can = useCan();
  const bolehUbah = can("eklaim.konfigurasi", "update");

  const [tik, setTik] = useState(0);
  const [memuat, setMemuat] = useState(true);
  const [data, setData] = useState<KonfigurasiEklaimDTO | null>(null);
  const [draf, setDraf] = useState<DrafKonfigurasi | null>(null);
  const [profil, setProfil] = useState<ProfilRsRingkas | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [tersentuh, setTersentuh] = useState<ReadonlySet<IsianKonfigurasi>>(new Set());
  const [proses, setProses] = useState<"simpan" | "uji" | null>(null);
  const [galatSimpan, setGalatSimpan] = useState<{ pesan: string; bentrok: boolean } | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<SimpanKonfigurasiInput | null>(null);
  const [pengumuman, setPengumuman] = useState("");
  const [sorot, setSorot] = useState<string | null>(null);
  const lompatKe = useRef(0);

  const refUrl = useRef<HTMLInputElement>(null);
  const refKunci = useRef<HTMLInputElement>(null);
  const refBulan = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const ac = new AbortController();
    void Promise.allSettled([getKonfigurasi(ac.signal), getRsProfil(ac.signal)]).then(([k, p]) => {
      if (ac.signal.aborted) return;
      if (k.status === "fulfilled") {
        setData(k.value);
        setDraf(drafDari(k.value));
        setTersentuh(new Set());
        setGalatSimpan(null);
        setGalatMuat(null);
      } else {
        setGalatMuat(pesanGalat(k.reason));
      }
      if (p.status === "fulfilled") setProfil({ nama: p.value.nama, kelas: p.value.kelas, kepemilikan: p.value.kepemilikan });
      setMemuat(false);
    });
    return () => ac.abort();
  }, [tik]);

  const ulang = () => {
    if (memuat) return;
    setMemuat(true);
    setTik((t) => t + 1);
  };

  const ubah = data && draf ? isianBerubah(data, draf) : new Set<IsianKonfigurasi>();
  const dirty = ubah.size > 0;
  const semuaGalat = data && draf ? cekSemua(draf, data.mode) : {};
  const galat = (f: IsianKonfigurasi) => (tersentuh.has(f) ? semuaGalat[f] : undefined);
  const sentuh = (f: IsianKonfigurasi) => {
    if (!ubah.has(f) || tersentuh.has(f)) return;
    setTersentuh((s) => new Set(s).add(f));
  };
  const setIsian = <K extends keyof DrafKonfigurasi>(k: K, v: DrafKonfigurasi[K]) => setDraf((d) => (d ? { ...d, [k]: v } : d));

  const uji = useCallback(async () => {
    setProses("uji");
    try {
      const k = await ujiKoneksi();
      toast.success("Koneksi E-Klaim berhasil", k.versiEklaim ? `E-Klaim ${k.versiEklaim}` : undefined);
      setPengumuman("Uji koneksi berhasil");
    } catch (e) {
      toast.error("Uji koneksi gagal", pesanGalat(e));
      setPengumuman("Uji koneksi gagal");
    }
    try {
      setData(await getKonfigurasi()); // status + galat uji terakhir (draf tidak disentuh)
    } catch {
      /* status lama tetap tampil */
    }
    setProses(null);
  }, []);

  const simpan = async (p: SimpanKonfigurasiInput) => {
    setProses("simpan");
    setGalatSimpan(null);
    let lanjutUji = false;
    try {
      const hasil = await simpanKonfigurasi(p);
      setData(hasil);
      setDraf(drafDari(hasil));
      setTersentuh(new Set());
      setKonfirmasi(null);
      toast.success(
        "Konfigurasi E-Klaim tersimpan",
        hasil.ditandaiBasi > 0 ? `${angka(hasil.ditandaiBasi)} klaim ditandai perlu kirim ulang data` : undefined,
      );
      setPengumuman("Konfigurasi tersimpan");
      lanjutUji = (p.baseUrl !== undefined || Boolean(p.kunci)) && hasil.mode !== "mock" && hasil.koneksi.status !== "belum_dikonfigurasi";
    } catch (e) {
      const bentrok = e instanceof ApiError && (e.code === "CONFLICT_VERSION" || e.status === 409);
      setGalatSimpan({ pesan: pesanGalat(e), bentrok });
      setKonfirmasi(null);
      setPengumuman(bentrok ? "Gagal menyimpan: konfigurasi sudah diubah admin lain" : "Gagal menyimpan konfigurasi");
    } finally {
      setProses(null);
    }
    if (lanjutUji) await uji();
  };

  const mulaiSimpan = () => {
    if (!data || !draf || proses || !bolehUbah) return;
    const g = cekSemua(draf, data.mode);
    const gagal = URUT_ISIAN.filter((f) => g[f]);
    if (gagal.length > 0) {
      setTersentuh((s) => new Set([...s, ...gagal]));
      const refIsian = { url: refUrl, kunci: refKunci, bulan: refBulan };
      refIsian[gagal[0]].current?.focus();
      setPengumuman(`${gagal.length} isian belum benar — perbaiki dulu sebelum menyimpan`);
      return;
    }
    const p = bangunPerubahan(data, draf);
    if (Object.keys(p).every((k) => k === "versi")) {
      setDraf(drafDari(data)); // hanya beda penulisan (mis. 6/2027 vs 06/2027) — tidak ada yang perlu disimpan
      return;
    }
    const berdampak =
      ((p.kodeTarif !== undefined || p.hcuDihitungIcu !== undefined) && data.klaimTerdampak > 0) ||
      (p.baseUrl !== undefined && Boolean(data.baseUrl) && data.mode !== "mock");
    if (berdampak) setKonfirmasi(p);
    else void simpan(p);
  };

  const kembalikan = (f: IsianKonfigurasi) => {
    if (!data || proses) return;
    const awal = drafDari(data);
    setIsian(f, awal[f]);
    setTersentuh((s) => {
      const n = new Set(s);
      n.delete(f);
      return n;
    });
  };

  // Lompat dari panel Kesiapan: gulir halus (kecuali prefers-reduced-motion) → tunggu gulir selesai (Promise
  // scrollIntoView; peramban lama: langsung) → fokus isian/judul tanpa gulir kedua → sorot kartu sebentar.
  // Token `lompatKe` membatalkan efek lanjutan bila pengguna sudah melompat lagi.
  const lompat = async (t: TujuanLompat) => {
    const bagian = document.getElementById(BAGIAN_TUJUAN[t]);
    if (!bagian) return;
    const token = ++lompatKe.current;
    const isian = t === "url" ? refUrl.current : t === "kunci" ? refKunci.current : t === "bulan" ? refBulan.current : null;
    const radio = t === "kodeTarif" ? bagian.querySelector<HTMLElement>('[role="radio"][data-state="checked"]:not(:disabled)') : null;
    const sasaran = isian ?? radio ?? bagian.querySelector<HTMLElement>("h2[tabindex]");
    const halus = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await (sasaran ?? bagian).scrollIntoView({ behavior: halus ? "smooth" : "auto", block: "center" });
    if (token !== lompatKe.current) return;
    sasaran?.focus({ preventScroll: true });
    setSorot(BAGIAN_TUJUAN[t]);
  };

  useEffect(() => {
    if (!sorot) return;
    const t = window.setTimeout(() => setSorot(null), 1600);
    return () => window.clearTimeout(t);
  }, [sorot]);

  const batalkan = () => {
    if (!data || proses) return;
    setDraf(drafDari(data));
    setTersentuh(new Set());
    setGalatSimpan(null);
  };

  // Ctrl/⌘+S menyimpan (handler terbaru lewat ref, listener dipasang sekali).
  const simpanRef = useRef(mulaiSimpan);
  useEffect(() => {
    simpanRef.current = mulaiSimpan;
  });
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        simpanRef.current();
      }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [dirty]);

  const hambatanUji = !data
    ? null
    : ubah.has("url") || ubah.has("kunci")
      ? "Uji memakai konfigurasi tersimpan — simpan perubahan alamat atau kunci dulu."
      : data.koneksi.status === "belum_dikonfigurasi"
        ? "Lengkapi alamat ws.php dan kunci enkripsi, lalu simpan."
        : null;
  const hanyaBaca = !bolehUbah;

  return (
    <div data-accent="teal" className="flex w-full flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
          <Settings2 className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 id="judul-konfigurasi" className="text-base font-semibold tracking-tight">
            Konfigurasi E-Klaim
          </h1>
          <p className="text-xs text-muted-foreground">
            Sambungan EHIS ke server E-Klaim RS dan isian yang berlaku untuk semua klaim
            {data?.updatedAt ? ` · terakhir diubah ${waktu(data.updatedAt)}` : ""}
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="xs"
          onClick={ulang}
          aria-disabled={memuat || undefined}
          className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
        >
          <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
          Muat ulang<span className="sr-only"> konfigurasi</span>
        </Button>
      </header>

      {galatMuat && (
        <GalatSederhana judul={data ? "Gagal memperbarui — menampilkan data terakhir" : "Konfigurasi gagal dimuat"} pesan={galatMuat} onUlang={ulang} />
      )}

      {!data || !draf ? (
        !galatMuat && <KerangkaMuat />
      ) : (
        <form
          noValidate
          aria-labelledby="judul-konfigurasi"
          onSubmit={(e) => {
            e.preventDefault();
            mulaiSimpan();
          }}
          className="flex flex-col gap-4"
        >
          {hanyaBaca && (
            <p className="flex items-start gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-700">
              <ShieldAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />
              Anda hanya bisa melihat konfigurasi. Mengubahnya butuh izin Ubah Konfigurasi E-Klaim (admin).
            </p>
          )}

          <StatusKoneksiKartu
            data={data}
            menguji={proses === "uji"}
            hambatanUji={hambatanUji}
            sorot={sorot === BAGIAN.koneksi}
            onUji={() => void uji()}
          />

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="flex min-w-0 flex-col gap-4">
              <KodeTarifKartu
                data={data}
                nilai={draf.kodeTarif}
                profil={profil}
                hanyaBaca={hanyaBaca}
                sorot={sorot === BAGIAN.kodeTarif}
                onUbah={(v) => setIsian("kodeTarif", v)}
              />
              <KoneksiServerKartu
                data={data}
                url={draf.url}
                kunci={draf.kunci}
                galat={{ url: galat("url"), kunci: galat("kunci") }}
                hanyaBaca={hanyaBaca}
                sorot={sorot === BAGIAN.server}
                refUrl={refUrl}
                refKunci={refKunci}
                onUrl={(v) => setIsian("url", v)}
                onKunci={(v) => setIsian("kunci", v)}
                onBlur={sentuh}
              />
              <BulanRmeKartu
                data={data}
                nilai={draf.bulan}
                galat={galat("bulan")}
                hanyaBaca={hanyaBaca}
                sorot={sorot === BAGIAN.bulan}
                refInput={refBulan}
                onUbah={(v) => setIsian("bulan", v)}
                onBlur={() => sentuh("bulan")}
              />
              <KebijakanHcuKartu
                data={data}
                nilai={draf.hcu}
                hanyaBaca={hanyaBaca}
                sorot={sorot === BAGIAN.hcu}
                onUbah={(v) => setIsian("hcu", v)}
              />
            </div>

            <aside aria-label="Ringkasan konfigurasi" className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-4">
              <KesiapanPanel data={data} profil={profil} ubah={ubah} onLompat={(t) => void lompat(t)} />
              <PerubahanPanel data={data} draf={draf} ubah={ubah} proses={proses !== null} onKembalikan={kembalikan} />
            </aside>
          </div>

          {/* Galat simpan + bilah simpan dalam satu wadah — lengket di bawah selama ada perubahan/galat, agar galat
              tidak tersembunyi jauh dari tombol Simpan. */}
          <div className={cn("flex flex-col gap-2", (dirty || galatSimpan) && "sticky bottom-3 z-10")}>
            {galatSimpan && (
              <div role="alert" className="flex flex-wrap items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs text-rose-900 shadow-sm ring-1 ring-rose-200">
                <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
                <div className="min-w-0 flex-1 basis-60">
                  <p className="font-semibold">{galatSimpan.bentrok ? "Konfigurasi sudah diubah admin lain" : "Konfigurasi gagal disimpan"}</p>
                  <p>{galatSimpan.pesan}</p>
                </div>
                {galatSimpan.bentrok && (
                  <Button type="button" variant="secondary" size="xs" onClick={ulang} className="bg-white shadow-xs">
                    <RotateCw aria-hidden="true" />
                    Muat ulang (perubahan Anda dibuang)
                  </Button>
                )}
              </div>
            )}

            {bolehUbah && (
              <div
                className={cn(
                  "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-4 py-2.5 ring-1 backdrop-blur transition-colors",
                  dirty ? "bg-amber-50/95 shadow-md ring-amber-200" : "bg-white/95 ring-slate-200",
                )}
              >
                <span className={cn("flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-[11px]", dirty ? "text-amber-900" : "text-muted-foreground")}>
                  <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dirty ? "bg-amber-500" : "bg-emerald-500")} />
                  {dirty ? (
                    <>
                      {angka(ubah.size)} perubahan belum disimpan
                      <kbd className="ml-1 hidden rounded bg-white/80 px-1 text-[10px] ring-1 ring-amber-200 sm:inline">Ctrl/⌘ S</kbd>
                    </>
                  ) : (
                    "Semua perubahan tersimpan"
                  )}
                </span>
                {dirty && (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={batalkan}
                      aria-disabled={proses !== null || undefined}
                      className="text-amber-950 hover:bg-amber-100 aria-disabled:opacity-50"
                    >
                      <Undo2 aria-hidden="true" />
                      Batalkan
                    </Button>
                    <Button
                      type="submit"
                      size="xs"
                      aria-disabled={proses !== null || undefined}
                      className="bg-teal-700 text-white hover:bg-teal-800 aria-disabled:cursor-wait aria-disabled:opacity-70"
                    >
                      {proses === "simpan" ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}
                      {proses === "simpan" ? "Menyimpan…" : "Simpan perubahan"}
                    </Button>
                  </span>
                )}
              </div>
            )}
          </div>

          {konfirmasi && (
            <KonfirmasiSimpanDialog
              buka
              data={data}
              perubahan={konfirmasi}
              proses={proses === "simpan"}
              onTutup={() => setKonfirmasi(null)}
              onSimpan={() => void simpan(konfirmasi)}
            />
          )}
        </form>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {pengumuman}
      </p>
    </div>
  );
}

function KerangkaMuat() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Skeleton className="h-36 w-full rounded-xl" />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-52 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
