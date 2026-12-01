"use client";

// Stok Opname (/ehis-inventory/opname) — daftar sesi hitung fisik per lokasi.
// • Ringkasan: 4 ubin = pintasan saringan status (aria-pressed, sinkron dengan grup saringan).
// • "Lanjutkan menghitung": kartu sesi yang masih berjalan (aksi paling sering) → ruang hitung.
// • Cari no. opname/lokasi/petugas · saring status & lokasi (grup tombol, bukan dropdown).
// • Mulai opname (izin inventory.opname:create) → Dialog pilih lokasi → langsung ke ruang hitung.
// Ruang hitung = halaman sendiri (/ehis-inventory/opname/:id): pekerjaan panjang punya URL, tahan
// muat ulang, dan tombol Kembali browser bekerja — bukan modal yang mengunci layar.
// Komponen shadcn: Card · Button · Badge · Skeleton · Empty · Alert · Dialog · RadioGroup.

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Ban, CheckCircle2, ClipboardCheck, ClipboardList, ClipboardPlus, RotateCw, SearchCheck, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCan } from "@/components/auth/Can";
import { KepalaKartu, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring, Meter, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { useSkeletonDelay } from "@/components/master/shared";
import { listOpname, type OpnameDTO } from "@/lib/api/inventory/opname";
import { cn } from "@/lib/ui/utils";
import { angka, fmtJamSaja, fmtTanggal } from "../beranda/berandaShared";
import MulaiOpnameDialog from "./MulaiOpnameDialog";
import TabelSesi from "./TabelSesi";
import { STATUS_OPNAME, bisaDiubah, cocokSesi, hrefSesi, ringkasHitung, type SaringSesi } from "./opnameShared";

interface Hasil {
  kunci: number;
  waktu: number;
  items: OpnameDTO[] | null;
  galat: string | null;
}

type Nada = "amber" | "sky" | "emerald" | "rose";
const IKON_NADA: Record<Nada, string> = {
  amber: "bg-amber-100 text-amber-700",
  sky: "bg-sky-100 text-sky-700",
  emerald: "bg-emerald-100 text-emerald-700",
  rose: "bg-rose-100 text-rose-700",
};

export default function StokOpname() {
  const id = useId();
  const router = useRouter();
  const tunda = useSkeletonDelay(300);
  const can = useCan();
  const bolehMulai = can("inventory.opname", "create");

  const [muat, setMuat] = useState(0);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<SaringSesi>("semua");
  const [lokasi, setLokasi] = useState("semua");
  const [mulai, setMulai] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    listOpname({ limit: 100 }, ac.signal)
      .then(({ items }) => {
        if (!ac.signal.aborted) setHasil({ kunci: muat, waktu: Date.now(), items, galat: null });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setHasil((p) => ({ kunci: muat, waktu: p?.waktu ?? 0, items: p?.items ?? null, galat: pesanGalat(e) }));
      });
    return () => ac.abort();
  }, [muat]);

  const memuat = hasil?.kunci !== muat;
  const items = hasil?.items ?? [];
  const siap = tunda && hasil?.items != null;
  const ulang = () => {
    if (!memuat) setMuat((n) => n + 1);
  };

  const berjalan = items.filter((s) => bisaDiubah(s.status));
  const sesiAktif = new Map<string, OpnameDTO>();
  for (const s of berjalan) if (!sesiAktif.has(s.locationId)) sesiAktif.set(s.locationId, s);

  const hitung = (st: SaringSesi) => items.filter((s) => cocokSesi(s.status, st)).length;
  const lokasiUnik = [...new Map(items.map((s) => [s.locationId, s.locationNama])).entries()];
  const t = q.trim().toLowerCase();
  const dgnCari = items.filter((s) => !t || s.noDokumen.toLowerCase().includes(t) || s.locationNama.toLowerCase().includes(t) || s.petugas.toLowerCase().includes(t));
  const dgnLokasi = dgnCari.filter((s) => lokasi === "semua" || s.locationId === lokasi);
  const tersaring = dgnLokasi.filter((s) => cocokSesi(s.status, status));

  const opsiStatus = (
    [
      ["semua", "Semua"],
      ["berjalan", "Sedang dihitung"],
      ["Review", "Siap diposting"],
      ["Posted", "Diposting"],
      ["Dibatalkan", "Dibatalkan"],
    ] as const
  )
    .map(([value, label]) => ({ value: value as SaringSesi, label, jumlah: dgnLokasi.filter((s) => cocokSesi(s.status, value)).length }))
    .filter((o) => o.value === "semua" || o.value === status || o.jumlah > 0);
  const opsiLokasi = [
    { value: "semua", label: "Semua lokasi", jumlah: dgnCari.length },
    ...lokasiUnik.map(([value, label]) => ({ value, label, jumlah: dgnCari.filter((s) => s.locationId === value).length })),
  ];

  const ubin: { kunci: SaringSesi; label: string; ikon: LucideIcon; nada: Nada; ket: string }[] = [
    { kunci: "berjalan", label: "Sedang dihitung", ikon: ClipboardList, nada: "amber", ket: "Masih ada barang belum dihitung" },
    { kunci: "Review", label: "Siap diposting", ikon: SearchCheck, nada: "sky", ket: "Terhitung semua, tunggu posting" },
    { kunci: "Posted", label: "Diposting", ikon: CheckCircle2, nada: "emerald", ket: "Selisih tercatat di ledger" },
    { kunci: "Dibatalkan", label: "Dibatalkan", ikon: Ban, nada: "rose", ket: "Arsip, tidak diposting" },
  ];

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <ClipboardCheck className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Stok Opname</h1>
          <p className="text-xs text-muted-foreground">Hitung fisik per lokasi, bandingkan dengan sistem, lalu posting selisihnya sebagai penyesuaian</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasil && hasil.waktu > 0 && (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              Diperbarui <time dateTime={new Date(hasil.waktu).toISOString()}>{fmtJamSaja(new Date(hasil.waktu))}</time>
            </span>
          )}
          <Button variant="secondary" size="xs" onClick={ulang} aria-disabled={memuat} className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60">
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> daftar sesi opname</span>
          </Button>
          {bolehMulai && (
            <Button size="xs" onClick={() => setMulai(true)}>
              <ClipboardPlus aria-hidden="true" />
              Mulai opname
            </Button>
          )}
        </div>
      </header>

      {hasil?.galat && (
        <GalatSederhana judul={hasil.items ? "Gagal memperbarui — menampilkan data terakhir" : "Daftar sesi opname gagal dimuat"} pesan={hasil.galat} onUlang={ulang} />
      )}

      {!(hasil?.galat && !hasil.items) && (
        <>
          <section aria-labelledby={`${id}-ringkasan`} className="@container">
            <h2 id={`${id}-ringkasan`} className="sr-only">
              Ringkasan sesi opname
            </h2>
            <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
              {ubin.map((u) => {
                const Ikon = u.ikon;
                return (
                  <li key={u.kunci}>
                    {siap ? (
                      <button
                        type="button"
                        aria-pressed={status === u.kunci}
                        onClick={() => setStatus((s) => (s === u.kunci ? "semua" : u.kunci))}
                        className={cn(
                          "block h-full w-full rounded-xl bg-white p-3 text-left shadow-xs transition-colors hover:bg-slate-50",
                          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600",
                          "aria-pressed:bg-emerald-50/60 aria-pressed:ring-1 aria-pressed:ring-emerald-300 aria-pressed:ring-inset",
                        )}
                      >
                        <span className="sr-only">Saring: </span>
                        <span className="flex items-center gap-2">
                          <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", IKON_NADA[u.nada])}>
                            <Ikon className="size-3.5" />
                          </span>
                          <span className="truncate text-[11px] font-medium text-muted-foreground">{u.label}</span>
                        </span>
                        <span className="mt-2 block text-xl leading-tight font-semibold tracking-tight tabular-nums">{angka(hitung(u.kunci))}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{u.ket}</span>
                      </button>
                    ) : (
                      <Skeleton className="h-23 rounded-xl bg-white" />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {siap && berjalan.length > 0 && (
            <Card className={KARTU}>
              <section aria-labelledby={`${id}-lanjut`} className="flex flex-col gap-3 py-4">
                <KepalaKartu judulId={`${id}-lanjut`} judul="Lanjutkan menghitung" deskripsi="Sesi yang belum diposting — hitungan tersimpan di server" />
                <ul className="grid gap-2 px-4 sm:grid-cols-2 xl:grid-cols-3">
                  {berjalan.slice(0, 6).map((s) => {
                    const r = ringkasHitung(s.lines);
                    const st = STATUS_OPNAME[s.status];
                    return (
                      <li key={s.id} className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold">{s.locationNama}</span>
                            <span className="block text-[11px] text-muted-foreground tabular-nums">
                              {s.noDokumen} · <time dateTime={s.tanggal}>{fmtTanggal(s.tanggal)}</time>
                            </span>
                          </span>
                          <BadgeNada tone={st.tone}>{st.label}</BadgeNada>
                        </div>
                        <Meter
                          value={r.terhitung}
                          max={Math.max(r.total, 1)}
                          tone={r.terhitung === r.total ? "emerald" : "amber"}
                          label={`${r.terhitung} dari ${r.total} barang terhitung`}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {angka(r.terhitung)}/{angka(r.total)} terhitung{r.selisih > 0 && ` · ${angka(r.selisih)} selisih`}
                          </span>
                          <Button asChild size="xs" variant={s.status === "Review" ? "default" : "secondary"} className={cn(s.status !== "Review" && "bg-white shadow-xs")}>
                            <Link href={hrefSesi(s.id)}>
                              {s.status === "Review" ? "Tinjau & posting" : "Lanjutkan"}
                              <span className="sr-only"> {s.noDokumen}</span>
                              <ArrowRight aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </Card>
          )}

          <Card className={KARTU}>
            <section aria-labelledby={`${id}-daftar`} className="flex flex-col gap-3 py-4">
              <h2 id={`${id}-daftar`} className="sr-only">
                Semua sesi opname
              </h2>
              <search className="flex flex-col gap-2 px-4">
                <div className="flex flex-wrap items-center gap-2">
                  <KolomSaring id={`${id}-cari`} value={q} onChange={setQ} label="Cari sesi opname" placeholder="Cari no. opname, lokasi, atau petugas…" />
                </div>
                {siap && items.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <SegmenFilter label="Saring status sesi" opsi={opsiStatus} value={status} onChange={setStatus} />
                    {lokasiUnik.length > 1 && <SegmenFilter label="Saring lokasi" opsi={opsiLokasi} value={lokasi} onChange={setLokasi} />}
                  </div>
                )}
              </search>

              {!siap ? (
                <div className="flex flex-col gap-2 px-4" aria-hidden="true">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-11 rounded-xl" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <KosongData
                  ikon={ClipboardCheck}
                  judul="Belum ada sesi opname"
                  deskripsi={bolehMulai ? "Mulai opname untuk men-snapshot stok sebuah lokasi, lalu masukkan hasil hitung fisik." : "Sesi opname yang dibuat petugas akan tampil di sini."}
                >
                  {bolehMulai && (
                    <Button size="xs" onClick={() => setMulai(true)}>
                      <ClipboardPlus aria-hidden="true" />
                      Mulai opname
                    </Button>
                  )}
                </KosongData>
              ) : tersaring.length === 0 ? (
                <SaringKosong
                  pesan="Tidak ada sesi yang cocok dengan pencarian atau saringan."
                  onReset={() => {
                    setQ("");
                    setStatus("semua");
                    setLokasi("semua");
                  }}
                />
              ) : (
                <div className="px-3">
                  <TabelSesi rows={tersaring} caption="Sesi stok opname, terbaru dulu" />
                </div>
              )}
              <p role="status" className="sr-only">
                {siap ? `${angka(tersaring.length)} sesi ditampilkan` : ""}
              </p>
            </section>
          </Card>
        </>
      )}

      {bolehMulai && (
        <MulaiOpnameDialog
          open={mulai}
          onOpenChange={setMulai}
          sesiAktif={sesiAktif}
          onDibuat={(s) => {
            setMulai(false);
            router.push(hrefSesi(s.id));
          }}
        />
      )}
    </div>
  );
}
