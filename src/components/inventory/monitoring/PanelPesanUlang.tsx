"use client";

// Panel "Perlu pesan ulang" Monitoring Stok: SEMUA baris stok (barang × lokasi) pada / di bawah
// titik pesan ulang dalam lingkup lokasi aktif, paling parah dulu (urutan server: status, lalu
// cakupan qty/ROP terkecil). Saran pesan = isi sampai batas maksimum (kosong bila maks belum diatur).
// Cari nama/kode · saring status (jumlah per opsi) · unduh CSV baris tersaring (bahan rencana
// pembelian) · nama barang = tautan ke Daftar Barang di lokasinya. Daftar panjang ditampilkan
// bertahap. Wadah sempit (@max-3xl): header disembunyikan, baris jadi kartu berlabel (data-label).
// Komponen shadcn: Card · Button · Badge (BadgeNada) · Input (KolomSaring) · Skeleton · Empty.

import { useId, useState } from "react";
import Link from "next/link";
import { PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong, TombolUnduh, useStatusAksi } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring, Meter, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { unduhCsv } from "@/components/bpjs/shared/csv";
import type { InvStockAlertRow } from "@/lib/schemas/inventory/dashboard";
import { cn } from "@/lib/ui/utils";
import { angka } from "../beranda/berandaShared";
import {
  STATUS_REORDER, URUTAN_STATUS, cocokCari, csvPesan, hrefBarang, namaBerkas, saranPesan, type SaringStatus,
} from "./monitoringShared";

const LANGKAH = 50;
const SEL = cn(
  "border-b border-slate-100 px-3 py-2.5 align-middle group-last:border-b-0",
  "@max-3xl:border-0 @max-3xl:p-0 @max-3xl:before:mb-0.5 @max-3xl:before:block @max-3xl:before:text-[11px] @max-3xl:before:text-muted-foreground @max-3xl:before:content-[attr(data-label)]",
);
const TH = "border-b border-slate-100 px-3 py-2 text-[11px] font-medium whitespace-nowrap text-muted-foreground";

export default function PanelPesanUlang({
  siap,
  rows,
  lingkupNama,
  bolehBarang,
  onSemuaLokasi,
}: {
  siap: boolean;
  /** Baris dalam lingkup lokasi aktif. */
  rows: readonly InvStockAlertRow[];
  /** Nama lokasi lingkup aktif; null = semua lokasi. */
  lingkupNama: string | null;
  bolehBarang: boolean;
  onSemuaLokasi: () => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<SaringStatus>("semua");
  const [batas, setBatas] = useState(LANGKAH);
  const { teks: teksAksi, umumkan } = useStatusAksi();

  const jumlah = (s: SaringStatus) => (s === "semua" ? rows.length : rows.filter((r) => r.status === s).length);
  const opsi = [
    { value: "semua" as const, label: "Semua", jumlah: rows.length },
    ...URUTAN_STATUS.map((s) => ({ value: s, label: STATUS_REORDER[s].label, jumlah: jumlah(s) })).filter((o) => o.jumlah > 0 || o.value === status),
  ];
  const tersaring = rows.filter((r) => (status === "semua" || r.status === status) && cocokCari(r, q));
  const tampil = tersaring.slice(0, batas);
  const adaSaring = q.trim() !== "" || status !== "semua";

  const reset = () => {
    setQ("");
    setStatus("semua");
    setBatas(LANGKAH);
  };
  const unduh = () => {
    unduhCsv(csvPesan(tersaring), namaBerkas("pesan-ulang"));
    umumkan(`${angka(tersaring.length)} baris pesan ulang diunduh sebagai CSV`);
  };

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Perlu pesan ulang"
          deskripsi={`Stok pada atau di bawah titik pesan ulang (ROP)${lingkupNama ? ` di ${lingkupNama}` : " di semua lokasi"} — saran pesan mengisi sampai batas maksimum`}
        >
          {siap && rows.length > 0 && <TombolUnduh onClick={unduh} jumlah={tersaring.length} />}
        </KepalaKartu>

        {!siap ? (
          <div className="px-4">
            <KerangkaDaftar baris={5} tinggi="h-12" />
          </div>
        ) : rows.length === 0 ? (
          <KosongData
            ikon={PackageCheck}
            judul={lingkupNama ? `Tidak ada barang perlu dipesan di ${lingkupNama}` : "Semua stok di atas titik pesan ulang"}
            deskripsi="Barang muncul di sini saat stoknya turun ke titik pesan ulang yang diatur di Daftar Barang."
          >
            {lingkupNama && (
              <Button variant="secondary" size="xs" onClick={onSemuaLokasi}>
                Lihat semua lokasi
              </Button>
            )}
          </KosongData>
        ) : (
          <>
            <search aria-label="Saring daftar pesan ulang" className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4">
              <KolomSaring
                id={`${id}-cari`}
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setBatas(LANGKAH);
                }}
                label="Cari barang perlu pesan ulang"
                placeholder="Cari nama atau kode barang…"
              />
              <SegmenFilter
                label="Saring status stok"
                opsi={opsi}
                value={status}
                onChange={(v) => {
                  setStatus(v);
                  setBatas(LANGKAH);
                }}
              />
            </search>

            <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
              {tersaring.length === rows.length
                ? `${angka(rows.length)} baris stok perlu dipesan`
                : `${angka(tersaring.length)} dari ${angka(rows.length)} baris cocok dengan saringan`}
            </p>
            <p role="status" className="sr-only">
              {teksAksi}
            </p>

            {tersaring.length === 0 ? (
              <SaringKosong pesan="Tidak ada barang yang cocok dengan pencarian atau saringan ini." onReset={reset} />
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
                      Barang perlu pesan ulang{lingkupNama ? ` di ${lingkupNama}` : ""}, paling parah dulu
                    </caption>
                    <thead className="sticky top-0 z-10 bg-white @max-3xl:hidden">
                      <tr>
                        <th scope="col" className={TH}>
                          Barang
                        </th>
                        <th scope="col" className={TH}>
                          Lokasi
                        </th>
                        <th scope="col" className={TH}>
                          Stok / ROP
                        </th>
                        <th scope="col" className={cn(TH, "text-right")}>
                          Saran pesan
                        </th>
                        <th scope="col" className={TH}>
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
                      {tampil.map((r) => (
                        <BarisPesan key={`${r.itemJenis}:${r.itemId}:${r.locationId}`} r={r} bolehBarang={bolehBarang} />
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

function BarisPesan({ r, bolehBarang }: { r: InvStockAlertRow; bolehBarang: boolean }) {
  const st = STATUS_REORDER[r.status as keyof typeof STATUS_REORDER];
  const saran = saranPesan(r);
  return (
    <tr
      className={cn(
        "group transition-colors hover:bg-slate-50/80",
        "@max-3xl:grid @max-3xl:grid-cols-2 @max-3xl:gap-x-3 @max-3xl:gap-y-2.5 @max-3xl:rounded-xl @max-3xl:bg-slate-50 @max-3xl:p-3",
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
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {r.kode ? `${r.kode} · ` : ""}
            {r.itemJenis}
          </span>
        </span>
      </th>
      <td data-label="Lokasi" className={cn(SEL, "text-muted-foreground @max-3xl:col-span-2")}>
        {r.locationNama}
      </td>
      <td data-label="Stok / ROP" className={SEL}>
        <span className="flex min-w-36 items-center gap-2">
          <Meter
            value={Math.min(r.qty, r.reorderPoint)}
            max={Math.max(1, r.reorderPoint)}
            tone={st?.tone ?? "slate"}
            label={`Stok ${r.qty} dari titik pesan ulang ${r.reorderPoint}`}
            className="w-16"
          />
          <span className="whitespace-nowrap tabular-nums">
            <span className="font-semibold">{angka(r.qty)}</span>
            <span className="text-muted-foreground">
              {" "}
              / {angka(r.reorderPoint)} {r.satuan}
            </span>
          </span>
        </span>
      </td>
      <td data-label="Saran pesan" className={cn(SEL, "text-right whitespace-nowrap tabular-nums @max-3xl:text-left")}>
        {saran === null ? (
          <span className="text-[11px] text-muted-foreground">Maks. belum diatur</span>
        ) : (
          <>
            <span className="font-semibold">{angka(saran)}</span> <span className="text-muted-foreground">{r.satuan}</span>
          </>
        )}
      </td>
      <td data-label="Status" className={SEL}>
        <BadgeNada tone={st?.tone ?? "slate"} titik>
          {st?.label ?? r.status}
        </BadgeNada>
      </td>
    </tr>
  );
}
