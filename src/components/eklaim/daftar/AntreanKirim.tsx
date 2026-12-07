"use client";

// Kartu "Antrean kirim" (EG-33, C-A25) di Klaim JKN — klaim yang menunggu dikirim ulang otomatis ke pusat data,
// yang tertahan (perlu tindakan), dan hasil 24 jam terakhir.
// • Tampil hanya bila ada isinya. Ubin jumlah per status; catatan bila runner latar mati atau konektor ditahan
//   sirkuit (gagal transport beruntun).
// • Rincian entri di <details> bawaan (terbuka otomatis bila ada yang ditahan) — isinya tetap ditemukan
//   "Cari di halaman" walau tertutup. Tiap entri: pasien, SEP (membuka ringkasan klaim), percobaan x/maks,
//   jadwal berikutnya, keterangan/galat terakhir, aksi Kirim ulang (ditahan/gagal) & Hentikan (menunggu/ditahan).
// • Selama ada entri menunggu/diproses, dimuat ulang tiap 10 dtk — hanya saat tab peramban terlihat. Perubahan
//   hasil (terkirim/ditahan/gagal) memicu `onBerubah` agar daftar klaim ikut segar, dan diumumkan lewat satu
//   role="status".
// Komponen shadcn: Card · Button · Badge (BadgeNada).

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, Clock, Play, RotateCcw, Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { batalAntrean, getAntrean, prosesAntrean, ulangAntrean } from "@/lib/api/eklaim/klaim";
import type { AntreanKirimDTO, AntreanKirimItemDTO, StatusAntreanKirim } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, fmtJam, labelBulan, waktuRelatif } from "../shared/klaimLabel";
import { BadgeNada, JenisRawatBadge, KARTU, pesanGalat } from "../shared/klaimUi";

const POLL_MS = 10_000;

const STATUS: Record<StatusAntreanKirim, { label: string; tone: "amber" | "sky" | "rose" | "emerald" | "slate" }> = {
  menunggu: { label: "Menunggu", tone: "amber" },
  diproses: { label: "Sedang dikirim", tone: "sky" },
  ditahan: { label: "Ditahan", tone: "rose" },
  gagal: { label: "Gagal", tone: "rose" },
  berhasil: { label: "Terkirim", tone: "emerald" },
  dibatalkan: { label: "Dihentikan", tone: "slate" },
};

/** Urutan tampil: yang perlu tindakan dulu. */
const URUT: StatusAntreanKirim[] = ["ditahan", "gagal", "diproses", "menunggu", "berhasil", "dibatalkan"];

const UBIN: { s: StatusAntreanKirim; label: string; nada: string }[] = [
  { s: "menunggu", label: "Menunggu", nada: "text-amber-800" },
  { s: "diproses", label: "Sedang dikirim", nada: "text-sky-800" },
  { s: "ditahan", label: "Ditahan", nada: "text-rose-800" },
  { s: "gagal", label: "Gagal · 24 jam", nada: "text-rose-800" },
  { s: "berhasil", label: "Terkirim · 24 jam", nada: "text-emerald-800" },
];

function ringkasHasil(a: AntreanKirimDTO): string {
  return `${a.jumlah.berhasil}|${a.jumlah.ditahan}|${a.jumlah.gagal}`;
}

function Entri({
  e,
  sekarang,
  bolehAksi,
  sibuk,
  onUlang,
  onBatal,
  onLihat,
}: {
  e: AntreanKirimItemDTO;
  sekarang: number;
  bolehAksi: boolean;
  sibuk: boolean;
  onUlang: () => void;
  onBatal: () => void;
  onLihat: () => void;
}) {
  const st = STATUS[e.status];
  const pesan = e.galat && (e.status === "ditahan" || e.status === "gagal") ? `${e.galat.kode}: ${e.galat.pesan}` : null;
  return (
    <li className={cn("flex flex-col gap-1.5 px-4 py-2.5", (e.status === "ditahan" || e.status === "gagal") && "bg-rose-50/40")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-xs font-medium">{e.pasien?.nama ?? "Klaim dihapus"}</span>
        <JenisRawatBadge jenis={e.jenisRawat} />
        <BadgeNada tone={st.tone} titik>
          {st.label}
        </BadgeNada>
        {e.asal === "kolektif" && <span className="text-[11px] text-muted-foreground">kirim banyak</span>}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
        <button
          type="button"
          onClick={onLihat}
          disabled={!e.pasien}
          className="rounded-sm font-medium text-teal-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:text-muted-foreground disabled:no-underline"
        >
          SEP {e.noSep}
        </button>
        {e.pasien && <span>RM {e.pasien.noRm}</span>}
        {e.bulan && <span>{labelBulan(e.bulan)}</span>}
        <span>
          Percobaan {angka(e.percobaan)}/{angka(e.maksPercobaan)}
        </span>
        {e.jadwalAt && (
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden="true" className="size-3" />
            {Date.parse(e.jadwalAt) <= sekarang ? "segera dicoba" : `dicoba lagi ${fmtJam(new Date(e.jadwalAt))}`}
          </span>
        )}
        {e.selesaiAt && <span>{waktuRelatif(e.selesaiAt, sekarang)}</span>}
      </p>
      {(pesan || e.keterangan) && (
        <p className={cn("text-[11px]", pesan ? "text-rose-800" : "text-muted-foreground")}>{pesan ?? e.keterangan}</p>
      )}
      {pesan && e.keterangan && <p className="text-[11px] text-muted-foreground">{e.keterangan}</p>}
      {bolehAksi && (e.status === "ditahan" || e.status === "gagal" || e.status === "menunggu") && (
        <div className="flex flex-wrap gap-1.5">
          {(e.status === "ditahan" || e.status === "gagal") && e.pasien && (
            <Button type="button" variant="outline" size="xs" onClick={onUlang} aria-disabled={sibuk} className="aria-disabled:opacity-60">
              <RotateCcw aria-hidden="true" />
              Kirim ulang<span className="sr-only"> klaim SEP {e.noSep}</span>
            </Button>
          )}
          {(e.status === "menunggu" || e.status === "ditahan") && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onBatal}
              aria-disabled={sibuk}
              className="text-rose-700 hover:bg-rose-50 hover:text-rose-800 aria-disabled:opacity-60"
            >
              <Square aria-hidden="true" />
              Hentikan<span className="sr-only"> pengiriman klaim SEP {e.noSep}</span>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export default function AntreanKirim({
  versi,
  sekarang,
  bolehKirim,
  onBerubah,
  onLihat,
}: {
  /** Naik saat halaman memuat ulang — antrean ikut dimuat. */
  versi: number;
  sekarang: number;
  bolehKirim: boolean;
  /** Hasil antrean berubah (terkirim/ditahan/gagal) → daftar klaim perlu dimuat ulang. */
  onBerubah: () => void;
  onLihat: (klaimId: string) => void;
}) {
  const id = useId();
  const [data, setData] = useState<AntreanKirimDTO | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [pengumuman, setPengumuman] = useState("");
  const jejak = useRef<string | null>(null);
  const onBerubahRef = useRef(onBerubah);
  useEffect(() => {
    onBerubahRef.current = onBerubah;
  }, [onBerubah]);

  const terima = useCallback((a: AntreanKirimDTO, dariPoll: boolean) => {
    const r = ringkasHasil(a);
    if (jejak.current !== null && jejak.current !== r && dariPoll) {
      setPengumuman(`Antrean kirim: ${a.jumlah.berhasil} terkirim, ${a.jumlah.ditahan} ditahan, ${a.jumlah.gagal} gagal dalam 24 jam.`);
      onBerubahRef.current();
    }
    jejak.current = r;
    setData(a);
    setGalat(null);
  }, []);

  const muat = useCallback(
    (signal?: AbortSignal, dariPoll = false) =>
      getAntrean(signal).then(
        (a) => terima(a, dariPoll),
        (e: unknown) => {
          if (!signal?.aborted) setGalat(pesanGalat(e));
        },
      ),
    [terima],
  );

  useEffect(() => {
    const ac = new AbortController();
    void muat(ac.signal);
    return () => ac.abort();
  }, [versi, muat]);

  const aktif = data ? data.jumlah.menunggu + data.jumlah.diproses : 0;
  useEffect(() => {
    if (aktif === 0) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void muat(undefined, true);
    }, POLL_MS);
    return () => window.clearInterval(t);
  }, [aktif, muat]);

  const aksi = async (kunci: string, kerja: () => Promise<AntreanKirimDTO>, sukses: string) => {
    if (sibuk) return;
    setSibuk(kunci);
    try {
      const a = await kerja();
      terima(a, false);
      toast.success(sukses);
      onBerubahRef.current();
    } catch (e) {
      toast.error("Aksi antrean kirim gagal", pesanGalat(e));
      void muat();
    } finally {
      setSibuk(null);
    }
  };

  if (!data) return null;
  const total = UBIN.reduce((s, u) => s + data.jumlah[u.s], 0);
  if (total === 0 && !galat) return null;

  const perluTindakan = data.jumlah.ditahan + data.jumlah.gagal;
  const items = [...data.items].sort((a, b) => URUT.indexOf(a.status) - URUT.indexOf(b.status));

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4">
          <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Send className="size-4" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Antrean kirim
            </h2>
            <p className="text-xs text-muted-foreground">
              Klaim yang gagal sampai ke pusat data dicoba lagi otomatis dengan jeda bertambah. Yang ditahan perlu dicek.
            </p>
          </div>
          {bolehKirim && aktif > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => void aksi("proses", prosesAntrean, "Antrean kirim diproses")}
              aria-disabled={sibuk !== null}
              className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              {sibuk === "proses" ? <Spinner className="size-3.5" aria-hidden="true" /> : <Play aria-hidden="true" />}
              Proses sekarang
            </Button>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-2 px-4 sm:grid-cols-3 lg:grid-cols-5">
          {UBIN.map((u) => (
            <div key={u.s} className="rounded-lg bg-slate-50 px-3 py-2">
              <dt className="text-[11px] text-muted-foreground">{u.label}</dt>
              <dd className={cn("text-base font-semibold tabular-nums", data.jumlah[u.s] > 0 ? u.nada : "text-slate-400")}>
                {angka(data.jumlah[u.s])}
              </dd>
            </div>
          ))}
        </dl>

        {(data.sirkuitTerbuka || !data.runnerAktif || galat) && (
          <div className="flex flex-col gap-1.5 px-4">
            {data.sirkuitTerbuka && (
              <p role="note" className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-900">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-rose-700" />
                Server E-Klaim gagal dijangkau beberapa kali berturut-turut — antrean berhenti sebentar lalu mencoba lagi sendiri.
              </p>
            )}
            {!data.runnerAktif && (
              <p role="note" className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-700" />
                Pengulangan otomatis dimatikan di server (EKLAIM_ANTREAN_INTERVAL_MS=0) — klaim yang menunggu hanya dikirim lewat
                “Proses sekarang”.
              </p>
            )}
            {galat && <p className="text-xs text-rose-800">Antrean gagal dimuat ulang: {galat}</p>}
          </div>
        )}

        {items.length > 0 && (
          <details open={perluTindakan > 0} className="group mx-4 rounded-lg ring-1 ring-slate-200">
            <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-xs font-medium hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 [&::-webkit-details-marker]:hidden">
              <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              Rincian antrean
              <span className="font-normal text-muted-foreground tabular-nums">{angka(items.length)} entri</span>
              {perluTindakan > 0 && (
                <span className="ml-auto rounded-full bg-rose-100 px-1.5 text-[10px] font-semibold text-rose-800 tabular-nums">
                  {angka(perluTindakan)} perlu dicek
                </span>
              )}
            </summary>
            <ul aria-label="Entri antrean kirim" className="relative max-h-[min(28rem,60dvh)] divide-y divide-slate-100 overflow-y-auto overscroll-contain border-t border-slate-100">
              {items.map((e) => (
                <Entri
                  key={e.id}
                  e={e}
                  sekarang={sekarang}
                  bolehAksi={bolehKirim}
                  sibuk={sibuk !== null}
                  onLihat={() => onLihat(e.klaimId)}
                  onUlang={() => void aksi(e.id, () => ulangAntrean(e.id), `Klaim SEP ${e.noSep} dikirim ulang`)}
                  onBatal={() => void aksi(e.id, () => batalAntrean(e.id), `Pengiriman klaim SEP ${e.noSep} dihentikan`)}
                />
              ))}
            </ul>
          </details>
        )}

        <p role="status" className="sr-only">
          {pengumuman}
        </p>
      </section>
    </Card>
  );
}
