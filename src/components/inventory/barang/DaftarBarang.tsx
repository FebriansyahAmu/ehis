"use client";

// Daftar Barang (/ehis-inventory/barang) — stok Obat & BMHP per lokasi farmasi (katalog yang
// ter-assign di Ketersediaan Farmasi), saldo = proyeksi ledger.
// • Lokasi: Select shadcn (bukan <select> bawaan), disimpan di URL (?lokasi=) agar bertahan saat
//   dimuat ulang/dibagikan. Ganti lokasi → data lokasi lama tidak ikut tampil.
// • Ringkasan (ubin = pintasan saringan) · cari nama/kode/kategori · saring jenis & status (jumlah
//   per opsi mengikuti saringan lain) · urut kolom · paginasi (pilihan jumlah per halaman = grup tombol).
// • Satu role="status" mengumumkan jumlah hasil & urutan (bukan aria-live di tabel).
// • Detail barang (Sheet) · Atur min/ROP/max & Penyesuaian stok (Dialog) — tombol hanya untuk yang
//   berizin (inventory.barang:update · inventory.opname:create; API tetap penjaga utama).
// • Galat muat: data terakhir lokasi yang sama tetap tampil + "Coba lagi".
// Komponen shadcn: Card · Select · Input · Button · Tooltip · Sheet · Dialog · RadioGroup · Textarea ·
// Badge · Skeleton · Empty · Alert.

import { useEffect, useId, useState } from "react";
import { Boxes, ChevronLeft, ChevronRight, MapPin, PackageOpen, RotateCw, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useCan } from "@/components/auth/Can";
import { KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { useSkeletonDelay } from "@/components/master/shared";
import { listInvLocations, listInvStock, type InvLocationDTO, type InvStockRowDTO } from "@/lib/api/inventory/stock";
import { cn } from "@/lib/ui/utils";
import { angka, fmtJamSaja } from "../beranda/berandaShared";
import RingkasanBarang, { type StatBarang } from "./RingkasanBarang";
import TabelBarang from "./TabelBarang";
import DetailBarangSheet from "./DetailBarangSheet";
import KebijakanStokDialog from "./KebijakanStokDialog";
import PenyesuaianStokDialog from "./PenyesuaianStokDialog";
import {
  LABEL_KOLOM,
  STATUS_STOK,
  URUTAN_STATUS,
  cocokCari,
  cocokStatus,
  kunciBaris,
  perluPesan,
  statusStok,
  urutBerikut,
  urutkan,
  type KolomUrut,
  type SaringJenis,
  type SaringStatus,
  type Urutan,
} from "./barangShared";

type HasilLokasi = { ok: true; list: InvLocationDTO[] } | { ok: false; pesan: string };
interface HasilStok {
  kunci: string;
  lokasi: string;
  /** Waktu data terakhir yang BERHASIL (0 = belum pernah untuk lokasi ini). */
  waktu: number;
  rows: InvStockRowDTO[] | null;
  galat: string | null;
}

const PER_HALAMAN = ["12", "25", "50"] as const;
const TIPE_LOKASI: Record<InvLocationDTO["tipe"], string> = { Gudang: "Gudang", Depo: "Depo farmasi", Unit: "Unit" };
const PEMICU =
  "h-8 w-full justify-start rounded-lg border-0 bg-slate-100 px-2.5 text-xs shadow-none focus-visible:bg-white focus-visible:ring-ring/40 sm:w-64 [&>svg:last-child]:ml-auto";

export default function DaftarBarang({ lokasiAwal, cariAwal }: { lokasiAwal?: string; cariAwal?: string }) {
  const id = useId();
  const tunda = useSkeletonDelay(300);
  const can = useCan();
  const bolehKebijakan = can("inventory.barang", "update");
  const bolehSesuaikan = can("inventory.opname", "create");

  const [lokasiList, setLokasiList] = useState<HasilLokasi | null>(null);
  const [cobaLokasi, setCobaLokasi] = useState(0);
  const [lokasi, setLokasi] = useState(lokasiAwal ?? "");
  const [muat, setMuat] = useState(0);
  const [stok, setStok] = useState<HasilStok | null>(null);

  const [q, setQ] = useState(cariAwal ?? "");
  const [jenis, setJenis] = useState<SaringJenis>("semua");
  const [status, setStatus] = useState<SaringStatus>("semua");
  const [urutan, setUrutan] = useState<Urutan>({ kolom: "status", arah: "ascending" });
  const [halaman, setHalaman] = useState(0);
  const [perHal, setPerHal] = useState<(typeof PER_HALAMAN)[number]>("12");

  const [detail, setDetail] = useState<InvStockRowDTO | null>(null);
  const [versiDetail, setVersiDetail] = useState(0);
  const [kebijakan, setKebijakan] = useState<InvStockRowDTO | null>(null);
  const [sesuaikan, setSesuaikan] = useState<InvStockRowDTO | null>(null);

  // Lokasi farmasi. Lokasi dari URL yang tak dikenal → lokasi pertama.
  useEffect(() => {
    const ac = new AbortController();
    listInvLocations(ac.signal)
      .then((list) => {
        if (ac.signal.aborted) return;
        setLokasiList({ ok: true, list });
        setLokasi((cur) => (list.some((l) => l.id === cur) ? cur : (list[0]?.id ?? "")));
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setLokasiList({ ok: false, pesan: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [cobaLokasi]);

  // Stok lokasi terpilih (ulang tiap ganti lokasi / muat ulang) — hanya untuk lokasi yang terverifikasi
  // ada di daftar (lokasi dari URL yang salah tidak sempat memicu galat).
  const lokasiValid = lokasiList?.ok === true && lokasiList.list.some((l) => l.id === lokasi);
  const kunci = `${lokasi}|${muat}`;
  useEffect(() => {
    if (!lokasiValid) return;
    const ac = new AbortController();
    listInvStock(lokasi, ac.signal)
      .then((rows) => {
        if (!ac.signal.aborted) setStok({ kunci, lokasi, waktu: Date.now(), rows, galat: null });
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        // Data terakhir lokasi yang SAMA dipertahankan; lokasi lain tidak.
        setStok((prev) =>
          prev && prev.lokasi === lokasi
            ? { ...prev, kunci, galat: pesanGalat(e) }
            : { kunci, lokasi, waktu: 0, rows: null, galat: pesanGalat(e) },
        );
      });
    return () => ac.abort();
  }, [lokasi, kunci, lokasiValid]);

  // Lokasi aktif di URL (?lokasi=) — riwayat diganti, bukan ditambah.
  useEffect(() => {
    if (!lokasiValid) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("lokasi") === lokasi) return;
    url.searchParams.set("lokasi", lokasi);
    window.history.replaceState(null, "", url);
  }, [lokasi, lokasiValid]);

  const memuat = lokasiValid && stok?.kunci !== kunci;
  const dataLokasi = stok && stok.lokasi === lokasi ? stok : null;
  const rows = dataLokasi?.rows ?? null;
  const daftarLokasi = lokasiList?.ok ? lokasiList.list : [];
  const lokasiNama = daftarLokasi.find((l) => l.id === lokasi)?.nama ?? "";
  const siap = tunda && rows !== null;

  // ── Saringan & urutan (jumlah per opsi mengikuti saringan lain) ──
  const semua = rows ?? [];
  const dgnCari = semua.filter((r) => cocokCari(r, q.trim()));
  const dgnJenis = dgnCari.filter((r) => jenis === "semua" || r.itemJenis === jenis);
  const tersaring = dgnJenis.filter((r) => cocokStatus(statusStok(r), status));
  const terurut = urutkan(tersaring, urutan);

  const totalHal = Math.max(1, Math.ceil(terurut.length / Number(perHal)));
  const hal = Math.min(halaman, totalHal - 1);
  const awal = hal * Number(perHal);
  const tampil = terurut.slice(awal, awal + Number(perHal));

  const stat: StatBarang = {
    jumlah: semua.length,
    nilai: semua.reduce((s, r) => s + r.qty * r.hargaSatuan, 0),
    perlu: semua.filter((r) => perluPesan(statusStok(r))).length,
    habis: semua.filter((r) => r.qty <= 0).length,
    dipesan: semua.filter((r) => r.qtyReserved > 0).length,
  };

  const opsiJenis = [
    { value: "semua" as const, label: "Semua", jumlah: dgnCari.length },
    { value: "Obat" as const, label: "Obat", jumlah: dgnCari.filter((r) => r.itemJenis === "Obat").length },
    { value: "BMHP" as const, label: "BMHP", jumlah: dgnCari.filter((r) => r.itemJenis === "BMHP").length },
  ];
  const hitungStatus = (s: SaringStatus) => dgnJenis.filter((r) => cocokStatus(statusStok(r), s)).length;
  const opsiStatus = [
    { value: "semua" as SaringStatus, label: "Semua status", jumlah: dgnJenis.length },
    { value: "perlu" as SaringStatus, label: "Perlu pesan ulang", jumlah: hitungStatus("perlu") },
    ...URUTAN_STATUS.map((s) => ({ value: s as SaringStatus, label: STATUS_STOK[s].label, jumlah: hitungStatus(s) })),
  ].filter((o) => o.value === "semua" || o.value === status || o.jumlah > 0);

  // Ganti saringan → kembali ke halaman 1 (di handler, bukan efek).
  const gantiLokasi = (v: string) => {
    setLokasi(v);
    setHalaman(0);
  };
  const gantiCari = (v: string) => {
    setQ(v);
    setHalaman(0);
    // `?cari=` hanya isian awal (tautan dari Monitoring); dibuang begitu pencarian diubah agar
    // muat ulang halaman tidak mengembalikan kata kunci lama.
    const url = new URL(window.location.href);
    if (url.searchParams.has("cari")) {
      url.searchParams.delete("cari");
      window.history.replaceState(null, "", url);
    }
  };
  const gantiJenis = (v: SaringJenis) => {
    setJenis(v);
    setHalaman(0);
  };
  const gantiStatus = (v: SaringStatus) => {
    setStatus(v);
    setHalaman(0);
  };
  const hapusSaringan = () => {
    setQ("");
    setJenis("semua");
    setStatus("semua");
    setHalaman(0);
  };
  const gantiUrut = (k: KolomUrut) => setUrutan((u) => urutBerikut(u, k));
  const ulang = () => {
    if (!memuat) setMuat((n) => n + 1);
  };

  const perbaruiBaris = (r: InvStockRowDTO, ubah: Partial<InvStockRowDTO>) => {
    setStok((prev) =>
      prev?.rows ? { ...prev, rows: prev.rows.map((x) => (kunciBaris(x) === kunciBaris(r) ? { ...x, ...ubah } : x)) } : prev,
    );
    setDetail((d) => (d && kunciBaris(d) === kunciBaris(r) ? { ...d, ...ubah } : d));
    setVersiDetail((v) => v + 1);
  };

  const pengumuman = siap
    ? `${angka(terurut.length)} barang ditampilkan, urut ${LABEL_KOLOM[urutan.kolom].toLowerCase()} ${urutan.arah === "ascending" ? "naik" : "turun"}`
    : "";

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Boxes className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Daftar Barang</h1>
          <p className="text-xs text-muted-foreground">Stok Obat dan BMHP per lokasi, sesuai katalog yang ter-assign di Ketersediaan Farmasi</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dataLokasi && dataLokasi.waktu > 0 && (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              Diperbarui <time dateTime={new Date(dataLokasi.waktu).toISOString()}>{fmtJamSaja(new Date(dataLokasi.waktu))}</time>
            </span>
          )}
          <Button
            variant="secondary"
            size="xs"
            onClick={ulang}
            aria-disabled={memuat || !lokasiValid}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> stok lokasi</span>
          </Button>
        </div>
      </header>

      {lokasiList && !lokasiList.ok ? (
        <GalatSederhana judul="Daftar lokasi gagal dimuat" pesan={lokasiList.pesan} onUlang={() => setCobaLokasi((n) => n + 1)} />
      ) : lokasiList?.ok && daftarLokasi.length === 0 ? (
        <Card className={KARTU}>
          <KosongData
            ikon={Warehouse}
            judul="Belum ada lokasi farmasi"
            deskripsi="Tambahkan ruangan bertipe Farmasi atau Gudang Farmasi di Master Unit & Ruangan agar stok bisa dicatat."
          />
        </Card>
      ) : (
        <>
          <RingkasanBarang siap={siap} stat={stat} saring={status} onSaring={gantiStatus} />

          <Card className={KARTU}>
            <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
              <h2 id={`${id}-judul`} className="sr-only">
                Stok barang
              </h2>

              <div className="flex flex-col gap-2 px-4">
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={`${id}-lokasi`} className="sr-only">
                    Lokasi
                  </label>
                  {lokasiList?.ok ? (
                    <Select value={lokasi} onValueChange={gantiLokasi}>
                      <SelectTrigger id={`${id}-lokasi`} size="sm" className={PEMICU}>
                        <MapPin aria-hidden="true" className="size-3.5" />
                        <SelectValue placeholder="Pilih lokasi" />
                      </SelectTrigger>
                      <SelectContent position="popper" data-accent="emerald">
                        {daftarLokasi.map((l) => (
                          <SelectItem key={l.id} value={l.id} className="text-xs">
                            {l.nama}
                            <span className="text-[11px] text-muted-foreground">{TIPE_LOKASI[l.tipe]}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Skeleton className="h-8 w-full rounded-lg sm:w-64" />
                  )}
                  <KolomSaring id={`${id}-cari`} value={q} onChange={gantiCari} label="Cari barang" placeholder="Cari nama, kode, atau kategori…" />
                </div>
                {siap && semua.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <SegmenFilter label="Saring jenis barang" opsi={opsiJenis} value={jenis} onChange={gantiJenis} />
                    <span aria-hidden="true" className="hidden h-4 w-px bg-slate-200 sm:block" />
                    <SegmenFilter label="Saring status stok" opsi={opsiStatus} value={status} onChange={gantiStatus} />
                  </div>
                )}
              </div>

              <p role="status" className="sr-only">
                {pengumuman}
              </p>

              {dataLokasi?.galat && (
                <div className="px-4">
                  <GalatSederhana
                    judul={rows ? "Gagal memperbarui — menampilkan data terakhir" : "Stok lokasi gagal dimuat"}
                    pesan={dataLokasi.galat}
                    onUlang={ulang}
                  />
                </div>
              )}

              {!siap ? (
                !dataLokasi?.galat && (
                  <div className="flex flex-col gap-2 px-4" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, i) => (
                      <Skeleton key={i} className="h-12 rounded-xl" />
                    ))}
                  </div>
                )
              ) : semua.length === 0 ? (
                <KosongData
                  ikon={PackageOpen}
                  judul="Belum ada barang di lokasi ini"
                  deskripsi="Barang muncul setelah di-assign ke lokasi ini di Mapping Hub → Ketersediaan Farmasi."
                />
              ) : tersaring.length === 0 ? (
                <SaringKosong pesan="Tidak ada barang yang cocok dengan pencarian atau saringan." onReset={hapusSaringan} />
              ) : (
                <div className="px-3">
                  <TabelBarang
                    rows={tampil}
                    caption={`Stok barang di ${lokasiNama || "lokasi terpilih"}`}
                    urutan={urutan}
                    onUrut={gantiUrut}
                    aksi={{
                      onDetail: setDetail,
                      onKebijakan: bolehKebijakan ? setKebijakan : undefined,
                      onSesuaikan: bolehSesuaikan ? setSesuaikan : undefined,
                    }}
                  />
                </div>
              )}

              {siap && terurut.length > Number(PER_HALAMAN[0]) && (
                <nav aria-label="Halaman daftar barang" className="flex flex-wrap items-center justify-between gap-2 px-4">
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    Menampilkan {angka(awal + 1)}–{angka(awal + tampil.length)} dari {angka(terurut.length)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">Per halaman</span>
                    <SegmenFilter
                      label="Barang per halaman"
                      opsi={PER_HALAMAN.map((p) => ({ value: p, label: p }))}
                      value={perHal}
                      onChange={(v) => {
                        setPerHal(v);
                        setHalaman(0);
                      }}
                    />
                    <span className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setHalaman(hal - 1)}
                        disabled={hal === 0}
                        aria-label="Halaman sebelumnya"
                      >
                        <ChevronLeft aria-hidden="true" />
                      </Button>
                      <span className="px-1 text-[11px] font-medium tabular-nums">
                        {hal + 1} / {totalHal}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setHalaman(hal + 1)}
                        disabled={hal >= totalHal - 1}
                        aria-label="Halaman berikutnya"
                      >
                        <ChevronRight aria-hidden="true" />
                      </Button>
                    </span>
                  </div>
                </nav>
              )}
            </section>
          </Card>
        </>
      )}

      <DetailBarangSheet
        row={detail}
        lokasiId={lokasi}
        versi={versiDetail}
        onClose={() => setDetail(null)}
        onKebijakan={bolehKebijakan ? setKebijakan : undefined}
        onSesuaikan={bolehSesuaikan ? setSesuaikan : undefined}
      />

      {kebijakan && (
        <KebijakanStokDialog
          key={kunciBaris(kebijakan)}
          row={kebijakan}
          lokasiId={lokasi}
          lokasiNama={lokasiNama}
          onClose={() => setKebijakan(null)}
          onSaved={(p) => {
            perbaruiBaris(kebijakan, { min: p.min, reorderPoint: p.reorderPoint, max: p.max });
            setKebijakan(null);
          }}
        />
      )}

      {sesuaikan && (
        <PenyesuaianStokDialog
          key={kunciBaris(sesuaikan)}
          row={sesuaikan}
          lokasiId={lokasi}
          lokasiNama={lokasiNama}
          onClose={() => setSesuaikan(null)}
          onSaved={(qtyAfter) => {
            perbaruiBaris(sesuaikan, { qty: qtyAfter });
            setSesuaikan(null);
          }}
        />
      )}
    </div>
  );
}
