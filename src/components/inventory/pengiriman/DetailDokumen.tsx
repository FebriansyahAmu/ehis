"use client";

// Panel detail dokumen Pengiriman (Sheet kanan) — dimuat dari server tiap dibuka (status terbaru,
// bukan salinan daftar). Draf: Posting (stok bertambah / dipindah FEFO) atau Batalkan, masing-masing
// lewat dialog konfirmasi yang menyebut dampaknya. Setelah aksi, panel & baris daftar diperbarui di
// tempat. Selama aksi berjalan panel tak bisa ditutup.
// Komponen shadcn: Sheet · Button · Badge (BadgeNada) · Dialog (KonfirmasiDialog) · Skeleton · Alert.

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Ban, Inbox, PackageCheck, Send, ArrowRightLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { cancelReceipt, getReceipt, postReceipt } from "@/lib/api/inventory/receipt";
import { cancelTransfer, getTransfer, postTransfer } from "@/lib/api/inventory/transfer";
import type { GoodsReceiptDTO } from "@/lib/schemas/inventory/receipt";
import type { StockTransferDTO } from "@/lib/schemas/inventory/transfer";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal, rp } from "../beranda/berandaShared";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";
import { STATUS_DOK, masihDraf, nilaiPenerimaan, ringkasBaris, type JenisDok } from "./pengirimanShared";

export type Dokumen = { jenis: "penerimaan"; d: GoodsReceiptDTO } | { jenis: "transfer"; d: StockTransferDTO };

export default function DetailDokumen({
  buka,
  onTutup,
  onBerubah,
  bolehUbah,
}: {
  buka: { jenis: JenisDok; id: string } | null;
  onTutup: () => void;
  onBerubah: (dok: Dokumen) => void;
  bolehUbah: boolean;
}) {
  const uid = useId();
  const [coba, setCoba] = useState(0);
  const [hasil, setHasil] = useState<{ kunci: string; dok: Dokumen | null; galat: string | null } | null>(null);
  const [tanya, setTanya] = useState<"posting" | "batal" | null>(null);
  const [sibuk, setSibuk] = useState(false);

  // Dependensi primitif (bukan objek `buka`) agar render ulang induk tidak memicu muat ulang.
  const jenisBuka = buka?.jenis ?? null;
  const idBuka = buka?.id ?? null;
  const kunci = jenisBuka && idBuka ? `${jenisBuka}:${idBuka}:${coba}` : "";
  useEffect(() => {
    if (!jenisBuka || !idBuka) return;
    const ac = new AbortController();
    const muat: Promise<Dokumen> =
      jenisBuka === "penerimaan"
        ? getReceipt(idBuka, ac.signal).then((d): Dokumen => ({ jenis: "penerimaan", d }))
        : getTransfer(idBuka, ac.signal).then((d): Dokumen => ({ jenis: "transfer", d }));
    muat
      .then((dok) => {
        if (!ac.signal.aborted) setHasil({ kunci, dok, galat: null });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setHasil({ kunci, dok: null, galat: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [jenisBuka, idBuka, kunci]);

  const milik = hasil && buka && hasil.kunci.startsWith(`${buka.jenis}:${buka.id}:`) ? hasil : null;
  const dok = milik?.dok ?? null;
  const memuat = !!buka && hasil?.kunci !== kunci;

  async function jalankan(aksi: "posting" | "batal") {
    if (!dok || sibuk) return;
    setSibuk(true);
    try {
      let baru: Dokumen;
      if (dok.jenis === "penerimaan") {
        const d = aksi === "posting" ? await postReceipt(dok.d.id) : await cancelReceipt(dok.d.id);
        baru = { jenis: "penerimaan", d };
        toast.success(aksi === "posting" ? "Penerimaan diposting" : "Penerimaan dibatalkan", aksi === "posting" ? `${d.noDokumen} — stok ${d.toLocationNama} bertambah` : d.noDokumen);
      } else {
        const d = aksi === "posting" ? await postTransfer(dok.d.id) : await cancelTransfer(dok.d.id);
        baru = { jenis: "transfer", d };
        toast.success(aksi === "posting" ? "Transfer diposting" : "Transfer dibatalkan", aksi === "posting" ? `${d.noDokumen} — stok pindah ke ${d.toLocationNama}` : `${d.noDokumen} — reservasi di ${d.fromLocationNama} dilepas`);
      }
      setHasil({ kunci, dok: baru, galat: null });
      onBerubah(baru);
      setTanya(null);
    } catch (e) {
      toast.error(aksi === "posting" ? "Gagal memposting" : "Gagal membatalkan", e instanceof ApiError ? e.message : undefined);
      // Status bisa sudah berubah oleh pengguna lain → muat ulang agar panel jujur.
      setTanya(null);
      setCoba((n) => n + 1);
    } finally {
      setSibuk(false);
    }
  }

  const draf = dok ? masihDraf(dok.d.status) : false;
  const r = dok ? ringkasBaris(dok.d.lines) : null;

  return (
    <Sheet open={!!buka} onOpenChange={(o) => !o && !sibuk && onTutup()}>
      <SheetContent data-accent="emerald" showCloseButton={!sibuk} className="w-full gap-0 border-0 p-0 text-foreground sm:max-w-xl">
        <SheetHeader className="gap-1 border-b border-slate-100 px-5 py-4 text-left">
          <div className="flex items-center gap-2.5 pr-8">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              {buka?.jenis === "transfer" ? <ArrowRightLeft className="size-4" /> : <Inbox className="size-4" />}
            </span>
            <SheetTitle className="min-w-0 truncate text-sm font-semibold tabular-nums">
              {dok?.d.noDokumen ?? (buka?.jenis === "transfer" ? "Transfer" : "Penerimaan")}
            </SheetTitle>
            {dok && (
              <BadgeNada tone={STATUS_DOK[dok.d.status].tone} titik>
                {STATUS_DOK[dok.d.status].label}
              </BadgeNada>
            )}
          </div>
          <SheetDescription className="text-xs">
            {!dok
              ? "Memuat dokumen…"
              : dok.jenis === "penerimaan"
                ? `${dok.d.vendorNama} → ${dok.d.toLocationNama} · ${fmtTanggal(dok.d.tanggal)}`
                : `${dok.d.fromLocationNama} → ${dok.d.toLocationNama} · ${fmtTanggal(dok.d.tanggal)}`}
          </SheetDescription>
        </SheetHeader>

        <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          {memuat && !dok ? (
            <KerangkaDaftar baris={4} tinggi="h-12" />
          ) : milik?.galat ? (
            <GalatSederhana judul="Dokumen gagal dimuat" pesan={milik.galat} onUlang={() => setCoba((n) => n + 1)} />
          ) : dok && r ? (
            <>
              <Banner dok={dok} />

              <dl className="grid grid-cols-2 gap-2">
                {dok.jenis === "penerimaan" ? (
                  <>
                    <Butir label="Rekanan" nilai={dok.d.vendorNama} />
                    <Butir label="Lokasi tujuan" nilai={dok.d.toLocationNama} />
                    <Butir label="No. surat jalan" nilai={dok.d.noSuratJalan ?? "—"} />
                    <Butir label="No. pesanan (PO)" nilai={dok.d.noPo ?? "—"} />
                  </>
                ) : (
                  <>
                    <Butir label="Dari" nilai={dok.d.fromLocationNama} />
                    <Butir label="Ke" nilai={dok.d.toLocationNama} />
                  </>
                )}
                <Butir label="Tanggal" nilai={fmtTanggal(dok.d.tanggal)} />
                <Butir label="Petugas" nilai={dok.d.petugas} />
              </dl>

              <section aria-labelledby={`${uid}-brg`} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 id={`${uid}-brg`} className="text-xs font-semibold">
                    Barang
                  </h3>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {angka(r.baris)} barang · {angka(r.unit)} unit
                    {dok.jenis === "penerimaan" && ` · ${rp(nilaiPenerimaan(dok.d))}`}
                  </p>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {dok.jenis === "penerimaan"
                    ? dok.d.lines.map((l, i) => (
                        <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 rounded-xl bg-slate-50 px-3 py-2.5">
                          <span className="truncate text-xs font-semibold">{l.nama}</span>
                          <span className="text-right text-xs font-semibold tabular-nums">{angka(l.qty)}</span>
                          <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                            {l.kode} · batch {l.batchNo}
                            {l.expiryDate ? ` · ED ${fmtTanggal(l.expiryDate)}` : ""}
                          </span>
                          <span className="text-right text-[11px] text-muted-foreground tabular-nums">
                            {l.hargaBeli > 0 ? `@ ${rp(l.hargaBeli)} = ${rp(l.qty * l.hargaBeli)}` : "harga —"}
                          </span>
                        </li>
                      ))
                    : dok.d.lines.map((l, i) => (
                        <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 rounded-xl bg-slate-50 px-3 py-2.5">
                          <span className="truncate text-xs font-semibold">{l.nama}</span>
                          <span className="text-right text-xs font-semibold tabular-nums">{angka(l.qty)}</span>
                          <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                            {l.kode} · {l.batchNo ? `batch ${l.batchNo}` : "batch dipilih FEFO saat posting"}
                          </span>
                        </li>
                      ))}
                </ul>
              </section>

              {dok.d.status === "Selesai" && (
                <Button asChild variant="ghost" size="xs" className="w-fit text-emerald-800">
                  <Link href={`/ehis-inventory/barang?lokasi=${encodeURIComponent(dok.d.toLocationId)}`}>
                    Lihat stok {dok.d.toLocationNama}
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </>
          ) : null}
        </div>

        {dok && draf && bolehUbah && (
          <SheetFooter className="flex-row items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
            <Button type="button" variant="ghost" size="xs" onClick={() => setTanya("batal")} className="mr-auto text-rose-700 hover:bg-rose-50 hover:text-rose-800">
              <Ban aria-hidden="true" />
              Batalkan dokumen
            </Button>
            <Button type="button" size="xs" onClick={() => setTanya("posting")}>
              <Send aria-hidden="true" />
              {dok.jenis === "penerimaan" ? "Posting — terima barang" : "Posting — pindahkan stok"}
            </Button>
          </SheetFooter>
        )}

        {dok && r && (
          <>
            <KonfirmasiDialog
              open={tanya === "posting"}
              onBatal={() => setTanya(null)}
              nada="emerald"
              ikon={PackageCheck}
              judul={dok.jenis === "penerimaan" ? "Posting penerimaan?" : "Posting transfer?"}
              subjudul={dok.d.noDokumen}
              sibuk={sibuk}
              utama={{ label: "Posting sekarang", labelSibuk: "Memposting…", ikon: Send, onClick: () => void jalankan("posting") }}
            >
              <p className="text-xs/relaxed text-muted-foreground">
                {dok.jenis === "penerimaan" ? (
                  <>
                    <Tebal>{angka(r.baris)} barang · {angka(r.unit)} unit</Tebal> ditambahkan ke stok <Tebal>{dok.d.toLocationNama}</Tebal> per batch & ED.
                  </>
                ) : (
                  <>
                    <Tebal>{angka(r.baris)} barang · {angka(r.unit)} unit</Tebal> dipindah dari <Tebal>{dok.d.fromLocationNama}</Tebal>{" "}
                    <ArrowRight role="img" aria-label="ke" className="inline size-3" /> <Tebal>{dok.d.toLocationNama}</Tebal>, batch terdekat kedaluwarsa dulu (FEFO).
                  </>
                )}{" "}
                Posting tercatat di riwayat stok dan tidak bisa dibatalkan — koreksi berikutnya lewat penyesuaian atau stok opname.
              </p>
            </KonfirmasiDialog>
            <KonfirmasiDialog
              open={tanya === "batal"}
              onBatal={() => setTanya(null)}
              nada="rose"
              ikon={Ban}
              judul={dok.jenis === "penerimaan" ? "Batalkan draf penerimaan?" : "Batalkan transfer?"}
              subjudul={dok.d.noDokumen}
              sibuk={sibuk}
              utama={{ label: "Batalkan dokumen", labelSibuk: "Membatalkan…", ikon: Ban, onClick: () => void jalankan("batal") }}
              labelBatal="Jangan batalkan"
            >
              <p className="text-xs/relaxed text-muted-foreground">
                {dok.jenis === "penerimaan" ? (
                  "Draf ditandai dibatalkan dan tetap tercatat. Stok tidak berubah karena draf belum pernah diposting."
                ) : (
                  <>
                    Reservasi <Tebal>{angka(r.unit)} unit</Tebal> di <Tebal>{dok.d.fromLocationNama}</Tebal> dilepas sehingga bisa dipakai lagi. Dokumen tetap tercatat sebagai dibatalkan.
                  </>
                )}
              </p>
            </KonfirmasiDialog>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Tebal({ children }: { children: ReactNode }) {
  return <span className="font-semibold text-foreground">{children}</span>;
}

function Butir({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-slate-50 px-3 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="truncate text-xs font-medium tabular-nums">{nilai}</dd>
    </div>
  );
}

function Banner({ dok }: { dok: Dokumen }) {
  const s = dok.d.status;
  const [nada, teks] =
    s === "Selesai"
      ? (["emerald", dok.jenis === "penerimaan" ? `Sudah diposting — stok ${dok.d.toLocationNama} bertambah.` : `Sudah diposting — stok pindah ke ${dok.d.toLocationNama}.`] as const)
      : s === "Dibatalkan"
        ? (["rose", "Dokumen dibatalkan — stok tidak berubah."] as const)
        : ([
            "amber",
            dok.jenis === "penerimaan"
              ? "Draf — stok belum berubah. Periksa barang, batch, dan ED terhadap surat jalan, lalu posting."
              : `Draf — stok di ${dok.d.fromLocationNama} sudah direservasi (tak bisa dipakai) sampai diposting atau dibatalkan.`,
          ] as const);
  return (
    <p
      className={cn(
        "rounded-xl px-3 py-2.5 text-xs/relaxed",
        nada === "emerald" && "bg-emerald-50 text-emerald-900",
        nada === "rose" && "bg-rose-50 text-rose-900",
        nada === "amber" && "bg-amber-50 text-amber-900",
      )}
    >
      {teks}
    </p>
  );
}
