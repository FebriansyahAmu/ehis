"use client";

// Panel "Kedaluwarsa (FEFO)" Monitoring Stok: SEMUA batch bersaldo dengan ED ≤ 120 hari (termasuk
// yang sudah lewat — masih di rak, perlu ditarik) dalam lingkup lokasi aktif, urut ED terdekat.
// Ubin rentang sisa hari (Sudah lewat · ≤ 30 · 31–90 · 91–120) = saringan sekaligus ringkasan
// jumlah batch & nilai berisiko; klik lagi untuk melepas. Cari nama/kode/batch · unduh CSV baris
// tersaring. Sisa hari dihitung dari tanggal kalender (bukan selisih jam).
// Wadah sempit (@max-3xl): header disembunyikan, baris jadi kartu berlabel (data-label).
// Komponen shadcn: Card · Button · Badge (BadgeNada) · Input (KolomSaring) · Skeleton · Empty.

import { useId, useState } from "react";
import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong, TombolUnduh, useStatusAksi } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring } from "@/components/bpjs/shared/vclaimUi";
import { DOT } from "@/components/bpjs/shared/badge";
import { unduhCsv } from "@/components/bpjs/shared/csv";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal, labelSisa, rp, rpRingkas } from "../beranda/berandaShared";
import { RENTANG_ED, URUTAN_RENTANG, cocokCari, csvED, hrefBarang, namaBerkas, type BarisED, type RentangED } from "./monitoringShared";

const LANGKAH = 50;
const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
const TH = "border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground";

type Saring = "semua" | RentangED;

export default function PanelKedaluwarsa({
  siap,
  rows,
  lingkupNama,
  bolehBarang,
  onSemuaLokasi,
}: {
  siap: boolean;
  /** Batch dalam lingkup lokasi aktif (urut ED terdekat). */
  rows: readonly BarisED[];
  lingkupNama: string | null;
  bolehBarang: boolean;
  onSemuaLokasi: () => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [rentang, setRentang] = useState<Saring>("semua");
  const [batas, setBatas] = useState(LANGKAH);
  const { teks: teksAksi, umumkan } = useStatusAksi();

  const ringkas = URUTAN_RENTANG.map((k) => {
    const isi = rows.filter((r) => r.rentang === k);
    return { k, jumlah: isi.length, nilai: isi.reduce((n, r) => n + r.nilai, 0) };
  });
  const tersaring = rows.filter((r) => (rentang === "semua" || r.rentang === rentang) && (cocokCari(r, q) || cocokBatch(r, q)));
  const tampil = tersaring.slice(0, batas);
  const nilaiTersaring = tersaring.reduce((n, r) => n + r.nilai, 0);

  const reset = () => {
    setQ("");
    setRentang("semua");
    setBatas(LANGKAH);
  };
  const unduh = () => {
    unduhCsv(csvED(tersaring), namaBerkas("kedaluwarsa"));
    umumkan(`${angka(tersaring.length)} batch kedaluwarsa diunduh sebagai CSV`);
  };

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Kedaluwarsa (FEFO)"
          deskripsi={`Batch bersaldo dengan ED ≤ 120 hari${lingkupNama ? ` di ${lingkupNama}` : " di semua lokasi"} — keluarkan yang terdekat dulu`}
        >
          {siap && rows.length > 0 && <TombolUnduh onClick={unduh} jumlah={tersaring.length} />}
        </KepalaKartu>

        {!siap ? (
          <div className="px-4">
            <KerangkaDaftar baris={5} tinggi="h-12" />
          </div>
        ) : rows.length === 0 ? (
          <KosongData
            ikon={CalendarCheck}
            judul={lingkupNama ? `Tidak ada batch akan kedaluwarsa di ${lingkupNama}` : "Tidak ada batch akan kedaluwarsa"}
            deskripsi="Semua batch bersaldo punya tanggal kedaluwarsa lebih dari 120 hari lagi."
          >
            {lingkupNama && (
              <Button variant="secondary" size="xs" onClick={onSemuaLokasi}>
                Lihat semua lokasi
              </Button>
            )}
          </KosongData>
        ) : (
          <>
            <div role="group" aria-label="Saring rentang sisa hari kedaluwarsa" className="grid grid-cols-2 gap-2 px-4 sm:grid-cols-4">
              {ringkas.map(({ k, jumlah, nilai }) => {
                const cfg = RENTANG_ED[k];
                const aktif = rentang === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={aktif}
                    onClick={() => {
                      setRentang(aktif ? "semua" : k);
                      setBatas(LANGKAH);
                    }}
                    className={cn(
                      "relative flex min-w-0 flex-col items-start gap-0.5 rounded-xl bg-slate-50 px-3 py-2.5 text-left transition-colors outline-none hover:bg-slate-100",
                      "focus-visible:ring-2 focus-visible:ring-emerald-600",
                      // Penanda terpilih = garis bawah dari BORDER (tetap tampil di forced-colors), bukan warna saja.
                      "after:absolute after:inset-x-3 after:bottom-0 after:border-b-2 after:border-transparent",
                      "aria-pressed:bg-emerald-50/70 aria-pressed:after:border-emerald-600",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span aria-hidden="true" className={cn("size-1.5 rounded-full", DOT[cfg.tone])} />
                      {cfg.label}
                    </span>
                    <span className={cn("text-sm font-semibold tabular-nums", jumlah === 0 && "text-muted-foreground", k === "lewat" && jumlah > 0 && "text-rose-800")}>
                      {angka(jumlah)} <span className="text-[11px] font-normal text-muted-foreground">batch</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">{jumlah > 0 ? rpRingkas(nilai) : cfg.ket}</span>
                  </button>
                );
              })}
            </div>

            <search aria-label="Cari batch kedaluwarsa" className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4">
              <KolomSaring
                id={`${id}-cari`}
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setBatas(LANGKAH);
                }}
                label="Cari batch akan kedaluwarsa"
                placeholder="Cari nama, kode, atau nomor batch…"
              />
            </search>

            <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
              {tersaring.length === rows.length ? `${angka(rows.length)} batch` : `${angka(tersaring.length)} dari ${angka(rows.length)} batch`}
              {tersaring.length > 0 && ` · nilai ${rp(nilaiTersaring)}`}
              {rentang !== "semua" && ` · ${RENTANG_ED[rentang].label}`}
            </p>
            <p role="status" className="sr-only">
              {teksAksi}
            </p>

            {tersaring.length === 0 ? (
              <SaringKosong pesan="Tidak ada batch yang cocok dengan pencarian atau rentang ini." onReset={reset} />
            ) : (
              <div className="@container px-2">
                <div
                  role="region"
                  tabIndex={0}
                  aria-labelledby={`${id}-caption`}
                  className="relative max-h-[min(40rem,70dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
                    <caption id={`${id}-caption`} className="sr-only">
                      Batch akan kedaluwarsa{lingkupNama ? ` di ${lingkupNama}` : ""}, urut tanggal kedaluwarsa terdekat
                    </caption>
                    <thead className="sticky top-0 z-10 bg-white @max-3xl:hidden">
                      <tr>
                        <th scope="col" className={TH}>
                          Barang
                        </th>
                        <th scope="col" className={TH}>
                          Batch
                        </th>
                        <th scope="col" className={TH}>
                          Lokasi
                        </th>
                        <th scope="col" className={cn(TH, "text-right")}>
                          Sisa stok
                        </th>
                        <th scope="col" className={cn(TH, "text-right")}>
                          Nilai
                        </th>
                        <th scope="col" className={TH}>
                          Kedaluwarsa
                        </th>
                      </tr>
                    </thead>
                    <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
                      {tampil.map((r) => (
                        <BarisBatch key={r.id} r={r} bolehBarang={bolehBarang} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tersaring.length > tampil.length && (
              <div className="flex justify-center px-4">
                <Button variant="secondary" size="xs" onClick={() => setBatas((n) => n + LANGKAH)}>
                  Tampilkan {angka(Math.min(LANGKAH, tersaring.length - tampil.length))} lagi
                  <span className="text-muted-foreground tabular-nums">
                    ({angka(tampil.length)}/{angka(tersaring.length)})
                  </span>
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </Card>
  );
}

function cocokBatch(r: BarisED, q: string): boolean {
  const t = q.trim().toLowerCase();
  return t !== "" && r.batchNo.toLowerCase().includes(t);
}

function BarisBatch({ r, bolehBarang }: { r: BarisED; bolehBarang: boolean }) {
  const cfg = RENTANG_ED[r.rentang];
  return (
    <tr
      className={cn(
        "group transition-colors hover:bg-slate-50/80",
        r.rentang === "lewat" && "bg-rose-50/40",
        "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
        r.rentang === "lewat" && "@max-3xl:bg-rose-50/60",
      )}
    >
      <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
        <span className="flex min-w-0 flex-col gap-0.5">
          {bolehBarang ? (
            <Link
              href={hrefBarang(r.locationId, r.kode)}
              className="w-fit truncate text-xs font-semibold outline-none hover:text-emerald-800 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              {r.nama}
            </Link>
          ) : (
            <span className="truncate text-xs font-semibold">{r.nama}</span>
          )}
          {r.kode && <span className="text-[11px] text-muted-foreground tabular-nums">{r.kode}</span>}
        </span>
      </th>
      <td data-label="Batch" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
        {r.batchNo}
      </td>
      <td data-label="Lokasi" className={cn(SEL, "text-muted-foreground")}>
        {r.locationNama}
      </td>
      <td data-label="Sisa stok" className={cn(SEL, "text-right whitespace-nowrap tabular-nums @max-3xl:text-left")}>
        <span className="font-semibold">{angka(r.qty)}</span> <span className="text-muted-foreground">{r.satuan}</span>
      </td>
      <td data-label="Nilai" className={cn(SEL, "text-right whitespace-nowrap tabular-nums @max-3xl:text-left")}>
        {rp(r.nilai)}
      </td>
      <td data-label="Kedaluwarsa" className={cn(SEL, "@max-3xl:col-span-2")}>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <time dateTime={r.expiryDate} className="whitespace-nowrap tabular-nums">
            {fmtTanggal(r.expiryDate)}
          </time>
          <BadgeNada tone={cfg.tone}>{labelSisa(r.sisa)}</BadgeNada>
        </span>
      </td>
    </tr>
  );
}
