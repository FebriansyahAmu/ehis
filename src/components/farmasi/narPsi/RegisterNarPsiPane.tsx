"use client";

// Register Narkotika & Psikotropika — laporan kepatuhan bulanan (read-only).
// Sumber: GET /farmasi/register-np?bulan=&lokasiId= (katalog master.Obat golongan N/P + ledger & saldo
// Inventory + identitas resep yang didispensasi). Rekap format SIPNAP per obat + kartu stok per obat
// (Sheet) + cetak laporan A4. Penerimaan/transfer/opname dicatat di Inventory, pengeluaran ke pasien
// dari dispensing Resep — BUKAN di sini. Galat muat: data terakhir yang berhasil tetap tampil.
// Komponen shadcn: Select · Button · Input · Alert · Skeleton · Empty · Tooltip · Sheet · Dialog.

import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock, ChevronLeft, ChevronRight, Info, PackageSearch, Printer, RotateCw, Search,
  ShieldAlert, ShieldX, TrendingDown, Waypoints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { Segmen } from "@/components/shared/landing/Segmen";
import CetakLaporanNarPsiDialog from "@/components/cetakan/registerNarPsi/CetakLaporanNarPsiDialog";
import { getRegisterNarPsi, type RegisterNarPsiDTO, type RegisterNpObatDTO } from "@/lib/api/farmasi/registerNarPsi";
import { cn } from "@/lib/ui/utils";
import { UbinSaring } from "../landing/UbinSaring";
import { KartuRekap, TabelRekap } from "./RekapNarPsi";
import { KartuStokSheet } from "./KartuStokSheet";
import {
  angka, batasSipnap, daftarBulan, fmtTanggal, geserBulan, kunciBulan, labelBulan, statusStok,
  type NarPsiKategori,
} from "./narPsiShared";

type SaringKat = "semua" | NarPsiKategori;
type Saring = "semua" | "bermutasi" | "rendah" | "cekganda";

const SEMUA_LOKASI = "semua";

/** Baris dispensing narkotika tanpa cek ganda tercatat (PMK 3/2015). */
function tanpaCekGanda(o: RegisterNpObatDTO): number {
  if (o.kategori !== "Narkotika") return 0;
  return o.mutasi.filter((m) => m.resep && !m.pembalikan && m.resep.doubleCheck !== true).length;
}

function lolos(o: RegisterNpObatDTO, s: Saring): boolean {
  if (s === "bermutasi") return o.mutasi.length > 0;
  if (s === "rendah") { const st = statusStok(o); return st === "rendah" || st === "habis"; }
  if (s === "cekganda") return tanpaCekGanda(o) > 0;
  return true;
}

export default function RegisterNarPsiPane() {
  const [bulanKini] = useState(() => kunciBulan(new Date()));
  const [hariIni] = useState(() => new Date());
  const [bulan, setBulan] = useState(bulanKini);
  const [lokasiId, setLokasiId] = useState(SEMUA_LOKASI);
  const [versi, setVersi] = useState(0);
  const [data, setData] = useState<RegisterNarPsiDTO | null>(null);
  // Hasil muat terakhir per kunci permintaan → `memuat` diturunkan (tanpa setState sinkron di efek).
  const [hasil, setHasil] = useState<{ kunci: string; galat: string | null } | null>(null);
  const kunci = `${bulan}|${lokasiId}|${versi}`;
  const memuat = hasil?.kunci !== kunci;
  const galat = hasil?.galat ?? null;
  const gagalAwal = data === null && galat !== null && !memuat;

  const [kat, setKat] = useState<SaringKat>("semua");
  const [saring, setSaring] = useState<Saring>("semua");
  const [cari, setCari] = useState("");
  const [bukaId, setBukaId] = useState<string | null>(null);
  const [cetak, setCetak] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    getRegisterNarPsi({ bulan, lokasiId: lokasiId === SEMUA_LOKASI ? undefined : lokasiId }, ac.signal)
      .then((r) => { setData(r); setHasil({ kunci, galat: null }); })
      .catch((e) => { if (!ac.signal.aborted) setHasil({ kunci, galat: pesanGalat(e) }); });
    return () => ac.abort();
  }, [bulan, lokasiId, kunci]);

  const obat = useMemo(() => data?.obat ?? [], [data]);
  const lokasiNama = lokasiId === SEMUA_LOKASI
    ? "Semua lokasi farmasi"
    : data?.lokasi.find((l) => l.id === lokasiId)?.nama ?? "Lokasi terpilih";

  const ringkas = useMemo(() => {
    const narkotika = obat.filter((o) => o.kategori === "Narkotika").length;
    const bermutasi = obat.filter((o) => o.mutasi.length > 0).length;
    const mutasi = obat.reduce((s, o) => s + o.mutasi.length, 0);
    const keluarResep = obat.reduce((s, o) => s + o.keluarResep, 0);
    const rendah = obat.filter((o) => lolos(o, "rendah")).length;
    const habis = obat.filter((o) => statusStok(o) === "habis").length;
    const cekGanda = obat.reduce((s, o) => s + tanpaCekGanda(o), 0);
    return { total: obat.length, narkotika, psikotropika: obat.length - narkotika, bermutasi, mutasi, keluarResep, rendah, habis, cekGanda };
  }, [obat]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return obat.filter((o) =>
      (kat === "semua" || o.kategori === kat) &&
      lolos(o, saring) &&
      (!q || `${o.nama} ${o.namaDagang} ${o.kode}`.toLowerCase().includes(q)),
    );
  }, [obat, kat, saring, cari]);

  const terbuka = bukaId ? obat.find((o) => o.obatId === bukaId) ?? null : null;
  const bulanPilihan = useMemo(() => daftarBulan(bulanKini), [bulanKini]);
  const adaSaringan = kat !== "semua" || saring !== "semua" || cari.trim() !== "";

  return (
    <div className="@container flex flex-col gap-4">
      {/* Kepala + kendali periode */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
          <ShieldAlert className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-900">Register narkotika &amp; psikotropika</h2>
          <p className="text-[11px] text-muted-foreground">UU 35/2009 · UU 5/1997 · Permenkes 5/2023 · rekap SIPNAP</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div role="group" aria-label="Periode laporan" className="flex items-center gap-0.5">
            <Button size="icon-xs" variant="ghost" aria-label="Bulan sebelumnya" onClick={() => setBulan((b) => geserBulan(b, -1))}>
              <ChevronLeft />
            </Button>
            <Select value={bulan} onValueChange={setBulan}>
              <SelectTrigger size="sm" aria-label="Bulan laporan" className="w-40 text-xs data-[size=sm]:h-7">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(bulanPilihan.includes(bulan) ? bulanPilihan : [bulan, ...bulanPilihan]).map((b) => (
                  <SelectItem key={b} value={b} className="text-xs">{labelBulan(b)}{b === bulanKini && " (berjalan)"}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="icon-xs" variant="ghost" aria-label="Bulan berikutnya" disabled={bulan >= bulanKini} onClick={() => setBulan((b) => geserBulan(b, 1))}>
              <ChevronRight />
            </Button>
          </div>

          <Select value={lokasiId} onValueChange={setLokasiId}>
            <SelectTrigger size="sm" aria-label="Lokasi farmasi" className="w-48 text-xs data-[size=sm]:h-7">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SEMUA_LOKASI} className="text-xs">Semua lokasi farmasi</SelectItem>
              {(data?.lokasi ?? []).map((l) => <SelectItem key={l.id} value={l.id} className="text-xs">{l.nama}</SelectItem>)}
            </SelectContent>
          </Select>

          <Button size="icon-xs" variant="outline" aria-label="Muat ulang register" disabled={memuat} onClick={() => setVersi((v) => v + 1)}>
            <RotateCw className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
          </Button>
          <Button size="xs" disabled={!data || memuat} onClick={() => setCetak(true)}>
            <Printer />Cetak laporan
          </Button>
        </div>
      </header>

      <BatasLapor bulan={bulan} berjalan={bulan === bulanKini} hariIni={hariIni} />

      {galat && (
        <GalatSederhana
          judul={data ? "Gagal memperbarui — menampilkan data terakhir" : "Register tidak dapat dimuat"}
          pesan={galat}
          onUlang={() => setVersi((v) => v + 1)}
        />
      )}

      {/* Ringkasan = pintasan saringan */}
      {!gagalAwal && <ul aria-label="Ringkasan register" className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        {!data ? (
          Array.from({ length: 4 }, (_, i) => <li key={i}><Skeleton className="h-19 rounded-xl bg-white" /></li>)
        ) : (
          <>
            <UbinSaring ikon={PackageSearch} nada="bg-slate-100 text-slate-700" label="Obat terdaftar" nilai={ringkas.total}
              ket={`${ringkas.narkotika} narkotika · ${ringkas.psikotropika} psikotropika`}
              aktif={saring === "semua"} onClick={() => setSaring("semua")} />
            <UbinSaring ikon={Waypoints} nada="bg-sky-100 text-sky-700" label="Bermutasi bulan ini" nilai={ringkas.bermutasi}
              ket={ringkas.keluarResep > 0 ? `${angka(ringkas.mutasi)} mutasi · ${angka(ringkas.keluarResep)} keluar resep` : `${angka(ringkas.mutasi)} mutasi`}
              aktif={saring === "bermutasi"} onClick={() => setSaring("bermutasi")} />
            <UbinSaring ikon={TrendingDown} nada="bg-amber-100 text-amber-700" label="Stok rendah / habis" nilai={ringkas.rendah}
              ket={ringkas.habis > 0 ? `${ringkas.habis} habis` : ringkas.rendah > 0 ? "Di bawah reorder point" : "Semua aman"}
              sorot={ringkas.rendah > 0 ? "amber" : undefined}
              aktif={saring === "rendah"} onClick={() => setSaring("rendah")} />
            <UbinSaring ikon={ShieldX} nada="bg-rose-100 text-rose-700" label="Cek ganda tak tercatat" nilai={ringkas.cekGanda}
              ket={ringkas.cekGanda > 0 ? "Penyerahan narkotika" : "Semua penyerahan tercek"}
              sorot={ringkas.cekGanda > 0 ? "rose" : undefined}
              aktif={saring === "cekganda"} onClick={() => setSaring("cekganda")} />
          </>
        )}
      </ul>}

      {/* Bilah saringan */}
      <div className="flex flex-wrap items-center gap-2">
        <Segmen<SaringKat>
          label="Kategori"
          value={kat}
          onChange={setKat}
          opsi={[
            { value: "semua", label: "Semua", n: ringkas.total },
            { value: "Narkotika", label: "Narkotika", n: ringkas.narkotika, dot: "bg-rose-500" },
            { value: "Psikotropika", label: "Psikotropika", n: ringkas.psikotropika, dot: "bg-pink-500" },
          ]}
        />
        <search className="relative ml-auto w-full max-w-64 @3xl:w-64">
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama atau kode obat"
            aria-label="Cari obat"
            className="h-7 pl-7 text-xs"
          />
        </search>
        {adaSaringan && (
          <Button size="xs" variant="ghost" onClick={() => { setKat("semua"); setSaring("semua"); setCari(""); }}>
            Bersihkan
          </Button>
        )}
      </div>

      <h3 id="judul-rekap-np" className="sr-only">Rekap bulanan {labelBulan(bulan)}</h3>
      <p role="status" className="-mt-2 text-[11px] text-muted-foreground tabular-nums">
        {data ? <>{tampil.length} dari {obat.length} obat · {labelBulan(data.bulan)} · {lokasiNama}</> : "Memuat register…"}
      </p>

      {gagalAwal ? null : !data ? (
        <div className="grid grid-cols-1 gap-2 @2xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl bg-white" />)}
        </div>
      ) : tampil.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-slate-300 bg-white py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon"><PackageSearch /></EmptyMedia>
            <EmptyTitle className="text-sm">{obat.length === 0 ? "Belum ada obat N/P di katalog" : "Tidak ada obat yang cocok"}</EmptyTitle>
            <EmptyDescription className="text-xs">
              {obat.length === 0
                ? "Tandai golongan narkotika/psikotropika di Master · Katalog Obat agar tercatat di register."
                : "Ubah saringan atau kata kunci pencarian."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className={cn("transition-opacity", memuat && "opacity-60")}>
          <div className="hidden @4xl:block">
            <TabelRekap obat={tampil} judulId="judul-rekap-np" onBuka={setBukaId} />
          </div>
          <ul className="grid grid-cols-1 gap-2 @2xl:grid-cols-2 @4xl:hidden">
            {tampil.map((o) => <li key={o.obatId}><KartuRekap o={o} onBuka={setBukaId} /></li>)}
          </ul>
        </div>
      )}

      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        Laporan baca-saja. Penerimaan, transfer, dan stok opname dicatat di modul Inventory; pengeluaran ke pasien
        tercatat saat resep diserahkan. Stok awal dihitung dari ledger per awal bulan.
      </p>

      <KartuStokSheet obat={terbuka} bulan={bulan} lokasiNama={lokasiNama} onOpenChange={(b) => !b && setBukaId(null)} />
      <CetakLaporanNarPsiDialog
        open={cetak}
        onOpenChange={setCetak}
        data={data}
        lokasiNama={lokasiNama}
        awal={kat}
      />
    </div>
  );
}

function BatasLapor({ bulan, berjalan, hariIni }: { bulan: string; berjalan: boolean; hariIni: Date }) {
  const { tanggal, sisaHari } = batasSipnap(bulan, hariIni);
  const nada = berjalan
    ? "bg-sky-50 text-sky-900 ring-sky-200"
    : sisaHari >= 0 && sisaHari <= 10
      ? "bg-amber-50 text-amber-900 ring-amber-200"
      : "bg-slate-50 text-slate-700 ring-slate-200";
  const pesan = berjalan
    ? <>Bulan masih berjalan — angka bisa bertambah. Lapor SIPNAP paling lambat <b>{fmtTanggal(tanggal)}</b>.</>
    : sisaHari >= 0
      ? <>Batas lapor SIPNAP {labelBulan(bulan)}: <b>{fmtTanggal(tanggal)}</b> · {sisaHari === 0 ? "hari ini" : `sisa ${sisaHari} hari`}.</>
      : <>Batas lapor SIPNAP {labelBulan(bulan)} sudah lewat ({fmtTanggal(tanggal)}).</>;
  return (
    <p className={cn("flex items-start gap-2 rounded-lg px-3 py-2 text-xs ring-1 ring-inset tabular-nums", nada)}>
      <CalendarClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>{pesan}</span>
    </p>
  );
}
