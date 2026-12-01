"use client";

// Rekanan (/ehis-inventory/rekanan) — master pemasok (PBF, distributor alkes, manufaktur) untuk
// penerimaan barang.
// • Ubin Aktif · Nonaktif · PBF tanpa no. izin = saringan (klik lagi = semua); saring jenis (jumlah
//   per opsi); cari nama/kode/kontak/telepon/email/izin/alamat; urut nama, waktu kirim, penerimaan
//   terakhir.
// • Panel kanan (Sheet) satu untuk lihat · ubah · tambah; `?rekanan=<id>` / `?rekanan=baru`
//   disinkronkan lewat history.replaceState (tautan dari form penerimaan membuka form tambah).
// • Perubahan (simpan, aktif/nonaktif, hapus) memperbarui baris di tempat; galat muat → data terakhir
//   tetap + "Coba lagi"; muat ulang lewat tombol atau otomatis saat tab terlihat lagi > 1 menit.
// Komponen shadcn: Card · Button · Sheet · Dialog · RadioGroup · Input · Textarea · Badge · Skeleton · Empty · Alert.

import { useEffect, useId, useRef, useState } from "react";
import { Handshake, Plus, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCan } from "@/components/auth/Can";
import { useSkeletonDelay } from "@/components/master/shared";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { DOT } from "@/components/bpjs/shared/badge";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { listVendors, type VendorDTO } from "@/lib/api/inventory/vendor";
import { cn } from "@/lib/ui/utils";
import { angka, fmtJamSaja } from "../beranda/berandaShared";
import PanelRekanan, { type PanelBuka } from "./PanelRekanan";
import TabelRekanan from "./TabelRekanan";
import {
  JENIS,
  LABEL_KOLOM,
  URUTAN_JENIS,
  cocokRekanan,
  cocokSaring,
  urutkan,
  type JenisRekanan,
  type KolomUrut,
  type SaringRekanan,
  type Urutan,
} from "./rekananShared";

const BASI_MS = 60_000;
const BATAS = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Arah awal saat kolom pertama kali dipilih. */
const ARAH_AWAL: Record<KolomUrut, Urutan["arah"]> = { nama: "ascending", waktuKirim: "ascending", terakhir: "descending" };

const UBIN: { k: Exclude<SaringRekanan, "semua">; label: string; ket: string; tone: "emerald" | "slate" | "amber" }[] = [
  { k: "Aktif", label: "Aktif", ket: "Bisa dipilih di penerimaan", tone: "emerald" },
  { k: "Non_Aktif", label: "Nonaktif", ket: "Riwayat tetap tersimpan", tone: "slate" },
  { k: "tanpaIzin", label: "PBF tanpa no. izin", ket: "Legalitas belum dicatat", tone: "amber" },
];

interface Muat {
  kunci: number;
  waktu: number;
  data: VendorDTO[] | null;
  lebih: boolean;
  galat: string | null;
}

function panelAwal(param?: string): PanelBuka | null {
  if (param === "baru") return { mode: "baru" };
  return param && UUID.test(param) ? { mode: "lihat", id: param } : null;
}

export default function Rekanan({ rekananAwal }: { rekananAwal?: string }) {
  const id = useId();
  const tunda = useSkeletonDelay(400);
  const can = useCan();
  const izin = {
    buat: can("inventory.rekanan", "create"),
    ubah: can("inventory.rekanan", "update"),
    hapus: can("inventory.rekanan", "delete"),
    terima: can("inventory.pengiriman", "create"),
  };

  const [muat, setMuat] = useState(0);
  const [hasil, setHasil] = useState<Muat | null>(null);
  const waktuRef = useRef(0);
  const [panel, setPanel] = useState<PanelBuka | null>(() => panelAwal(rekananAwal));
  const [saring, setSaring] = useState<SaringRekanan>("semua");
  const [jenis, setJenis] = useState<"semua" | JenisRekanan>("semua");
  const [q, setQ] = useState("");
  const [urutan, setUrutan] = useState<Urutan>({ kolom: "nama", arah: "ascending" });

  useEffect(() => {
    const ac = new AbortController();
    listVendors({ limit: BATAS }, ac.signal)
      .then(({ items, cursor }) => {
        if (ac.signal.aborted) return;
        const waktu = Date.now();
        waktuRef.current = waktu;
        setHasil({ kunci: muat, waktu, data: items, lebih: cursor !== null, galat: null });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setHasil((p) => ({ kunci: muat, waktu: p?.waktu ?? 0, data: p?.data ?? null, lebih: p?.lebih ?? false, galat: pesanGalat(e) }));
      });
    return () => ac.abort();
  }, [muat]);

  useEffect(() => {
    const onTerlihat = () => {
      if (document.visibilityState === "visible" && waktuRef.current > 0 && Date.now() - waktuRef.current > BASI_MS) setMuat((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onTerlihat);
    return () => document.removeEventListener("visibilitychange", onTerlihat);
  }, []);

  // `?rekanan=<id>|baru` — riwayat diganti, bukan ditambah.
  const paramPanel = panel ? (panel.mode === "baru" ? "baru" : panel.id) : null;
  useEffect(() => {
    const url = new URL(window.location.href);
    if (paramPanel) url.searchParams.set("rekanan", paramPanel);
    else url.searchParams.delete("rekanan");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [paramPanel]);

  const memuat = hasil?.kunci !== muat;
  const data = hasil?.data ?? null;
  const semua = data ?? [];
  const siap = tunda && data !== null;

  const ubahData = (f: (rows: VendorDTO[]) => VendorDTO[]) => setHasil((p) => (p && p.data ? { ...p, data: f(p.data) } : p));
  const tersimpan = (v: VendorDTO, baru: boolean) =>
    ubahData((rows) =>
      baru ? [...rows, { ...v, penerimaan: { diposting: 0, terakhir: null } }] : rows.map((x) => (x.id === v.id ? { ...x, ...v, penerimaan: x.penerimaan } : x)),
    );
  const terhapus = (vid: string) => {
    ubahData((rows) => rows.filter((x) => x.id !== vid));
    setPanel(null);
  };

  const jumlahJenis = (j: JenisRekanan) => semua.filter((v) => v.jenis === j && cocokSaring(v, saring)).length;
  const tersaring = urutkan(
    semua.filter((v) => cocokSaring(v, saring) && (jenis === "semua" || v.jenis === jenis) && cocokRekanan(v, q)),
    urutan,
  );
  const adaSaring = saring !== "semua" || jenis !== "semua" || q.trim() !== "";
  const reset = () => {
    setSaring("semua");
    setJenis("semua");
    setQ("");
  };
  const gantiUrut = (k: KolomUrut) =>
    setUrutan((u) => (u.kolom === k ? { kolom: k, arah: u.arah === "ascending" ? "descending" : "ascending" } : { kolom: k, arah: ARAH_AWAL[k] }));

  const vendorPanel = panel && panel.mode !== "baru" ? (semua.find((v) => v.id === panel.id) ?? null) : null;

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Handshake className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Rekanan</h1>
          <p className="text-xs text-muted-foreground">Pemasok obat, BMHP, dan alat kesehatan — kontak, legalitas, dan waktu kirim untuk perencanaan pengadaan</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {hasil && hasil.waktu > 0 && (
              <>
                Diperbarui <time dateTime={new Date(hasil.waktu).toISOString()}>{fmtJamSaja(new Date(hasil.waktu))}</time>
              </>
            )}
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => !memuat && setMuat((n) => n + 1)}
            aria-disabled={memuat}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> daftar rekanan</span>
          </Button>
          {izin.buat && (
            <Button size="xs" onClick={() => setPanel({ mode: "baru" })} aria-haspopup="dialog">
              <Plus aria-hidden="true" />
              Rekanan baru
            </Button>
          )}
        </div>
      </header>

      {hasil?.galat && (
        <GalatSederhana
          judul={data ? "Gagal memperbarui — menampilkan data terakhir" : "Daftar rekanan gagal dimuat"}
          pesan={hasil.galat}
          onUlang={() => setMuat((n) => n + 1)}
        />
      )}

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
          <KepalaKartu judulId={`${id}-judul`} judul="Daftar rekanan" deskripsi="Hanya rekanan aktif yang bisa dipilih saat mencatat penerimaan barang" />

          {!siap ? (
            <div className="px-4">
              <KerangkaDaftar baris={5} tinggi="h-12" />
            </div>
          ) : semua.length === 0 ? (
            <KosongData ikon={Handshake} judul="Belum ada rekanan" deskripsi="Tambahkan PBF, distributor, atau manufaktur yang memasok barang ke rumah sakit.">
              {izin.buat && (
                <Button size="xs" onClick={() => setPanel({ mode: "baru" })} aria-haspopup="dialog">
                  <Plus aria-hidden="true" />
                  Rekanan baru
                </Button>
              )}
            </KosongData>
          ) : (
            <>
              <div role="group" aria-label="Saring status rekanan" className="grid grid-cols-3 gap-2 px-4">
                {UBIN.map((u) => {
                  const n = semua.filter((v) => cocokSaring(v, u.k)).length;
                  const aktif = saring === u.k;
                  return (
                    <button
                      key={u.k}
                      type="button"
                      aria-pressed={aktif}
                      onClick={() => setSaring(aktif ? "semua" : u.k)}
                      className={cn(
                        "relative flex min-w-0 flex-col items-start gap-0.5 rounded-xl bg-slate-50 px-3 py-2.5 text-left transition-colors outline-none hover:bg-slate-100",
                        "focus-visible:ring-2 focus-visible:ring-emerald-600",
                        "after:absolute after:inset-x-3 after:bottom-0 after:border-b-2 after:border-transparent",
                        "aria-pressed:bg-emerald-50/70 aria-pressed:after:border-emerald-600",
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT[u.tone])} />
                        <span className="truncate">{u.label}</span>
                      </span>
                      <span className={cn("text-sm font-semibold tabular-nums", n === 0 && "text-muted-foreground", u.k === "tanpaIzin" && n > 0 && "text-amber-800")}>
                        {angka(n)}
                      </span>
                      <span className="hidden truncate text-[11px] text-muted-foreground sm:block">{u.ket}</span>
                    </button>
                  );
                })}
              </div>

              <search aria-label="Cari dan saring rekanan" className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4">
                <KolomSaring id={`${id}-cari`} value={q} onChange={setQ} label="Cari rekanan" placeholder="Cari nama, kode, kontak, telepon, atau no. izin…" />
                <SegmenFilter
                  label="Saring jenis rekanan"
                  opsi={[
                    { value: "semua" as const, label: "Semua", jumlah: semua.filter((v) => cocokSaring(v, saring)).length },
                    ...URUTAN_JENIS.map((j) => ({ value: j, label: JENIS[j].label, jumlah: jumlahJenis(j) })),
                  ]}
                  value={jenis}
                  onChange={setJenis}
                />
              </search>

              <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
                {tersaring.length === semua.length ? `${angka(semua.length)} rekanan` : `${angka(tersaring.length)} dari ${angka(semua.length)} rekanan`}
                {hasil?.lebih && ` (${angka(BATAS)} pertama dimuat)`} · urut {LABEL_KOLOM[urutan.kolom].toLowerCase()} {urutan.arah === "ascending" ? "naik" : "turun"}
              </p>

              {tersaring.length === 0 ? (
                <SaringKosong pesan={adaSaring ? "Tidak ada rekanan yang cocok dengan pencarian atau saringan ini." : "Tidak ada rekanan."} onReset={reset} />
              ) : (
                <div className="px-2">
                  <TabelRekanan
                    rows={tersaring}
                    caption={`Daftar rekanan, urut ${LABEL_KOLOM[urutan.kolom].toLowerCase()}`}
                    urutan={urutan}
                    onUrut={gantiUrut}
                    onBuka={(vid) => setPanel({ mode: "lihat", id: vid })}
                  />
                </div>
              )}
            </>
          )}
        </section>
      </Card>

      <PanelRekanan
        panel={panel}
        vendor={vendorPanel}
        memuatDaftar={data === null}
        izin={izin}
        onMode={setPanel}
        onTutup={() => setPanel(null)}
        onTersimpan={tersimpan}
        onTerhapus={terhapus}
      />
    </div>
  );
}
