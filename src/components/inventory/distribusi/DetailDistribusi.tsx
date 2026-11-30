"use client";

// Panel detail permintaan Distribusi (Sheet kanan) — dimuat dari server tiap dibuka (status terbaru,
// bukan salinan daftar). Menunggu: "Proses & keluarkan" (stok pindah dari gudang/depo pemberi ke unit
// peminta, FEFO) atau "Batalkan permintaan" (reservasi dilepas), masing-masing lewat dialog
// konfirmasi yang menyebut dampaknya. Semua status: "Ajukan lagi" membuka form berisi salinan
// rute & barang (amprahan rutin). Selama aksi berjalan panel tak bisa ditutup.
// Komponen shadcn: Sheet · Button · Badge (BadgeNada) · Dialog (KonfirmasiDialog) · Skeleton · Alert.

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Ban, CopyPlus, PackageCheck, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { cancelDistribusi, fulfillDistribusi, getDistribusi } from "@/lib/api/inventory/distribusi";
import type { DistribusiDTO } from "@/lib/schemas/inventory/distribusi";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal } from "../beranda/berandaShared";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";
import { hariIniYmd, masihDraf, selisihHari } from "../pengiriman/pengirimanShared";
import { STATUS_DST, hrefSalin, labelUmur, ringkasMinta } from "./distribusiShared";

export default function DetailDistribusi({
  idBuka,
  onTutup,
  onBerubah,
  bolehUbah,
  bolehBuat,
}: {
  idBuka: string | null;
  onTutup: () => void;
  onBerubah: (d: DistribusiDTO) => void;
  bolehUbah: boolean;
  bolehBuat: boolean;
}) {
  const uid = useId();
  const [coba, setCoba] = useState(0);
  const [hasil, setHasil] = useState<{ kunci: string; d: DistribusiDTO | null; galat: string | null } | null>(null);
  const [tanya, setTanya] = useState<"proses" | "batal" | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const kunci = idBuka ? `${idBuka}:${coba}` : "";
  useEffect(() => {
    if (!idBuka) return;
    const ac = new AbortController();
    getDistribusi(idBuka, ac.signal)
      .then((d) => {
        if (!ac.signal.aborted) setHasil({ kunci, d, galat: null });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setHasil({ kunci, d: null, galat: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [idBuka, kunci]);

  const milik = hasil && idBuka && hasil.kunci.startsWith(`${idBuka}:`) ? hasil : null;
  const d = milik?.d ?? null;
  const memuat = !!idBuka && hasil?.kunci !== kunci;

  async function jalankan(aksi: "proses" | "batal") {
    if (!d || sibuk) return;
    setSibuk(true);
    try {
      const baru = aksi === "proses" ? await fulfillDistribusi(d.id) : await cancelDistribusi(d.id);
      if (aksi === "proses") toast.success("Permintaan diproses", `${baru.noDokumen} — barang dikeluarkan ke ${baru.toLocationNama}`);
      else toast.success("Permintaan dibatalkan", `${baru.noDokumen} — reservasi di ${baru.fromLocationNama} dilepas`);
      setHasil({ kunci, d: baru, galat: null });
      onBerubah(baru);
      setTanya(null);
    } catch (e) {
      toast.error(aksi === "proses" ? "Gagal memproses permintaan" : "Gagal membatalkan", e instanceof ApiError ? e.message : undefined);
      // Status bisa sudah diubah petugas lain → muat ulang agar panel jujur.
      setTanya(null);
      setCoba((n) => n + 1);
    } finally {
      setSibuk(false);
    }
  }

  const menunggu = d ? masihDraf(d.status) : false;
  const r = d ? ringkasMinta(d.lines) : null;
  const st = d ? STATUS_DST[d.status] : null;

  return (
    <Sheet open={!!idBuka} onOpenChange={(o) => !o && !sibuk && onTutup()}>
      <SheetContent data-accent="emerald" showCloseButton={!sibuk} className="w-full gap-0 border-0 p-0 text-foreground sm:max-w-xl">
        <SheetHeader className="gap-1 border-b border-slate-100 px-5 py-4 text-left">
          <div className="flex items-center gap-2.5 pr-8">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Share2 className="size-4" />
            </span>
            <SheetTitle className="min-w-0 truncate text-sm font-semibold tabular-nums">{d?.noDokumen ?? "Permintaan distribusi"}</SheetTitle>
            {st && (
              <BadgeNada tone={st.tone} titik>
                {st.label}
              </BadgeNada>
            )}
          </div>
          <SheetDescription className="text-xs">
            {d ? `${d.toLocationNama} meminta dari ${d.fromLocationNama} · ${fmtTanggal(d.tanggal)}` : "Memuat permintaan…"}
          </SheetDescription>
        </SheetHeader>

        <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          {memuat && !d ? (
            <KerangkaDaftar baris={4} tinggi="h-12" />
          ) : milik?.galat ? (
            <GalatSederhana judul="Permintaan gagal dimuat" pesan={milik.galat} onUlang={() => setCoba((n) => n + 1)} />
          ) : d && r ? (
            <>
              <Banner d={d} unit={r.minta} />

              <div className="flex items-stretch gap-2">
                <Rute label="Unit peminta" nama={d.toLocationNama} utama />
                <span aria-hidden="true" className="flex items-center text-muted-foreground">
                  <ArrowLeft className="size-4" />
                </span>
                <Rute label="Diminta dari" nama={d.fromLocationNama} />
              </div>

              <dl className="grid grid-cols-2 gap-2">
                <Butir label="Pemohon" nilai={d.pemohon} />
                <Butir label="Tanggal permintaan" nilai={fmtTanggal(d.tanggal)} />
                <Butir label="Diproses oleh" nilai={d.petugas ?? (menunggu ? "Belum diproses" : "—")} />
                <Butir label="Total" nilai={`${angka(r.baris)} barang · ${angka(r.minta)} unit`} />
              </dl>

              <section aria-labelledby={`${uid}-brg`} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 id={`${uid}-brg`} className="text-xs font-semibold">
                    Barang diminta
                  </h3>
                  {d.status === "Selesai" && (
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {angka(r.keluar)} dari {angka(r.minta)} unit dikeluarkan
                    </p>
                  )}
                </div>
                <ul className="flex flex-col gap-1.5">
                  {d.lines.map((l, i) => {
                    const kurang = d.status === "Selesai" ? l.qtyMinta - l.qtyKeluar : 0;
                    return (
                      <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 rounded-xl bg-slate-50 px-3 py-2.5">
                        <span className="truncate text-xs font-semibold">{l.nama}</span>
                        <span className="text-right text-xs tabular-nums">
                          {d.status === "Selesai" ? (
                            <>
                              <span className="font-semibold text-emerald-800">{angka(l.qtyKeluar)}</span>
                              <span className="text-muted-foreground"> / {angka(l.qtyMinta)}</span>
                            </>
                          ) : (
                            <span className="font-semibold">{angka(l.qtyMinta)}</span>
                          )}
                        </span>
                        <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                          {l.kode} · {l.itemJenis}
                        </span>
                        <span className={cn("text-right text-[11px] tabular-nums", kurang > 0 ? "text-amber-800" : "text-muted-foreground")}>
                          {d.status === "Selesai" ? (kurang > 0 ? `kurang ${angka(kurang)}` : "dikeluarkan / diminta") : "diminta"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <div className="flex flex-wrap gap-1">
                {d.status === "Selesai" && (
                  <Button asChild variant="ghost" size="xs" className="text-emerald-800">
                    <Link href={`/ehis-inventory/barang?lokasi=${encodeURIComponent(d.toLocationId)}`}>
                      Lihat stok {d.toLocationNama}
                      <ArrowUpRight aria-hidden="true" />
                    </Link>
                  </Button>
                )}
                {bolehBuat && !sibuk && (
                  <Button asChild variant="ghost" size="xs" className="text-emerald-800">
                    <Link href={hrefSalin(d.id)}>
                      <CopyPlus aria-hidden="true" />
                      Ajukan lagi dengan barang yang sama
                    </Link>
                  </Button>
                )}
              </div>
            </>
          ) : null}
        </div>

        {d && menunggu && bolehUbah && (
          <SheetFooter className="flex-row items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
            <Button type="button" variant="ghost" size="xs" onClick={() => setTanya("batal")} className="mr-auto text-rose-700 hover:bg-rose-50 hover:text-rose-800">
              <Ban aria-hidden="true" />
              Batalkan permintaan
            </Button>
            <Button type="button" size="xs" onClick={() => setTanya("proses")}>
              <PackageCheck aria-hidden="true" />
              Proses & keluarkan barang
            </Button>
          </SheetFooter>
        )}

        {d && r && (
          <>
            <KonfirmasiDialog
              open={tanya === "proses"}
              onBatal={() => setTanya(null)}
              nada="emerald"
              ikon={PackageCheck}
              judul="Proses & keluarkan barang?"
              subjudul={d.noDokumen}
              sibuk={sibuk}
              utama={{ label: "Keluarkan sekarang", labelSibuk: "Memproses…", ikon: PackageCheck, onClick: () => void jalankan("proses") }}
            >
              <p className="text-xs/relaxed text-muted-foreground">
                <Tebal>
                  {angka(r.baris)} barang · {angka(r.minta)} unit
                </Tebal>{" "}
                dikeluarkan dari <Tebal>{d.fromLocationNama}</Tebal> ke <Tebal>{d.toLocationNama}</Tebal>, batch terdekat kedaluwarsa dulu (FEFO). Pengeluaran
                tercatat di riwayat stok dan tidak bisa dibatalkan — koreksi berikutnya lewat transfer balik atau penyesuaian.
              </p>
            </KonfirmasiDialog>
            <KonfirmasiDialog
              open={tanya === "batal"}
              onBatal={() => setTanya(null)}
              nada="rose"
              ikon={Ban}
              judul="Batalkan permintaan?"
              subjudul={d.noDokumen}
              sibuk={sibuk}
              utama={{ label: "Batalkan permintaan", labelSibuk: "Membatalkan…", ikon: Ban, onClick: () => void jalankan("batal") }}
              labelBatal="Jangan batalkan"
            >
              <p className="text-xs/relaxed text-muted-foreground">
                Reservasi <Tebal>{angka(r.minta)} unit</Tebal> di <Tebal>{d.fromLocationNama}</Tebal> dilepas sehingga bisa dipakai lagi. {d.toLocationNama} tidak
                menerima barang; permintaan tetap tercatat sebagai dibatalkan.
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

function Rute({ label, nama, utama = false }: { label: string; nama: string; utama?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl px-3 py-2", utama ? "bg-emerald-50" : "bg-slate-50")}>
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className={cn("truncate text-xs font-semibold", utama && "text-emerald-900")}>{nama}</span>
    </div>
  );
}

function Butir({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-slate-50 px-3 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="truncate text-xs font-medium tabular-nums">{nilai}</dd>
    </div>
  );
}

function Banner({ d, unit }: { d: DistribusiDTO; unit: number }) {
  if (d.status === "Selesai") {
    return <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-xs/relaxed text-emerald-900">Selesai — barang sudah dikeluarkan dan stok {d.toLocationNama} bertambah.</p>;
  }
  if (d.status === "Dibatalkan") {
    return <p className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs/relaxed text-rose-900">Permintaan dibatalkan — reservasi dilepas, stok tidak berubah.</p>;
  }
  const umur = selisihHari(hariIniYmd(), d.tanggal);
  return (
    <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs/relaxed text-amber-900">
      Menunggu diproses (diajukan {labelUmur(umur)}). {angka(unit)} unit di {d.fromLocationNama} sudah direservasi untuk permintaan ini sehingga tidak terpakai
      unit lain sampai diproses atau dibatalkan.
    </p>
  );
}
