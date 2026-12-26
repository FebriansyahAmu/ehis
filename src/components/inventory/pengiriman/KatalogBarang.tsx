"use client";

// Katalog barang di lokasi terpilih untuk form Pengiriman (klik = tambah ke dokumen).
// • Penerimaan: semua barang yang terdaftar di lokasi tujuan (termasuk stok 0); barang yang sama
//   boleh ditambah lebih dari sekali (beda batch/ED dalam satu surat jalan) → lencana jumlah baris.
// • Transfer: stok TERSEDIA di lokasi sumber (saldo − reservasi); satu baris per barang (FEFO saat
//   posting), barang tanpa stok tersedia tidak bisa dipilih. Dipakai juga form Distribusi.
// Cari nama/kode; Enter = tambah kode yang cocok persis (alur pemindai barcode) atau satu-satunya
// hasil. Daftar dibatasi agar tetap ringan — persempit dengan pencarian.
// Komponen shadcn: Input · Button · Badge (BadgeNada) · Skeleton.

import { useId, useState } from "react";
import { Check, MapPin, Plus, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import type { InvStockRowDTO } from "@/lib/api/inventory/stock";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../beranda/berandaShared";

const BATAS = 80;
type Jenis = "semua" | "Obat" | "BMHP";

export const kunciBarang = (r: Pick<InvStockRowDTO, "itemJenis" | "itemId">) => `${r.itemJenis}:${r.itemId}`;

type StokBarang = Pick<InvStockRowDTO, "qty" | "qtyReserved" | "batchLewat">;

const jumlahLewat = ({ batchLewat }: StokBarang): number => batchLewat.reduce((n, b) => n + b.qty, 0);

export const tersedia = (r: StokBarang): number => Math.max(0, Math.min(r.qty - r.qtyReserved, r.qty - jumlahLewat(r)));

export const bisaDipindah = (r: StokBarang, batchLewat: string | null): number =>
  batchLewat ? Math.max(0, Math.min(r.batchLewat.find((b) => b.batchNo === batchLewat)?.qty ?? 0, r.qty - r.qtyReserved)) : tersedia(r);

export default function KatalogBarang({
  mode,
  lokasiNama,
  rows,
  galat,
  onUlang,
  dipilih,
  onTambah,
  catatan,
  petunjuk,
}: {
  mode: "penerimaan" | "transfer" | "distribusi";
  /** null = lokasi belum dipilih. */
  lokasiNama: string | null;
  /** null = sedang dimuat. */
  rows: readonly InvStockRowDTO[] | null;
  galat: string | null;
  onUlang: () => void;
  /** Kunci barang → jumlah baris di dokumen. */
  dipilih: ReadonlyMap<string, number>;
  onTambah: (r: InvStockRowDTO) => void;
  /** Catatan sorotan per kunci barang (mis. "perlu di Depo IGD"), tampil amber di bawah nama. */
  catatan?: ReadonlyMap<string, string>;
  /** Pengganti petunjuk saat lokasi belum dipilih. */
  petunjuk?: string;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [jenis, setJenis] = useState<Jenis>("semua");

  const semua = rows ?? [];
  const t = q.trim().toLowerCase();
  const cocok = semua.filter(
    (r) => (jenis === "semua" || r.itemJenis === jenis) && (!t || r.nama.toLowerCase().includes(t) || r.kode.toLowerCase().includes(t)),
  );
  const tampil = cocok.slice(0, BATAS);
  const jmlObat = semua.filter((r) => r.itemJenis === "Obat").length;

  const bisaDitambah = (r: InvStockRowDTO) =>
    mode === "penerimaan" || (!dipilih.has(kunciBarang(r)) && (mode === "transfer" ? r.qty - r.qtyReserved : tersedia(r)) > 0);
  const tambah = (r: InvStockRowDTO) => {
    if (bisaDitambah(r)) onTambah(r);
  };

  return (
    <section aria-labelledby={`${id}-judul`} className="flex min-w-0 flex-col gap-2.5 rounded-xl bg-slate-50 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 id={`${id}-judul`} className="truncate text-xs font-semibold">
          Katalog {lokasiNama ?? "lokasi"}
        </h3>
        {rows && <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{angka(semua.length)} barang</span>}
      </div>

      {!lokasiNama ? (
        <p className="flex flex-col items-center gap-1.5 px-4 py-10 text-center text-xs text-muted-foreground">
          <MapPin aria-hidden="true" className="size-5 text-slate-400" />
          {petunjuk ?? (mode === "penerimaan" ? "Pilih lokasi tujuan untuk menampilkan barangnya." : "Pilih lokasi sumber untuk menampilkan stok yang bisa dipindahkan.")}
        </p>
      ) : galat ? (
        <GalatSederhana judul="Katalog gagal dimuat" pesan={galat} onUlang={onUlang} />
      ) : !rows ? (
        <KerangkaDaftar baris={5} tinggi="h-11" />
      ) : (
        <>
          <search aria-label={`Cari di katalog ${lokasiNama}`} className="flex flex-col gap-2">
            <div className="relative">
              <label htmlFor={`${id}-cari`} className="sr-only">
                Cari barang di katalog
              </label>
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${id}-cari`}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  const persis = cocok.find((r) => r.kode.toLowerCase() === t);
                  const pilih = persis ?? (cocok.length === 1 ? cocok[0] : undefined);
                  if (pilih && bisaDitambah(pilih)) {
                    onTambah(pilih);
                    setQ("");
                  }
                }}
                placeholder="Cari nama atau kode, Enter untuk menambah…"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="done"
                className="h-8 rounded-lg border-0 bg-white pl-8 text-xs shadow-none placeholder:text-muted-foreground/70 focus-visible:ring-ring/40 md:text-xs"
              />
            </div>
            <SegmenFilter
              label="Saring jenis barang"
              opsi={[
                { value: "semua", label: "Semua", jumlah: semua.length },
                { value: "Obat", label: "Obat", jumlah: jmlObat },
                { value: "BMHP", label: "BMHP", jumlah: semua.length - jmlObat },
              ]}
              value={jenis}
              onChange={setJenis}
            />
          </search>

          {semua.length === 0 ? (
            <p className="px-2 py-8 text-center text-xs text-muted-foreground">
              {mode === "penerimaan"
                ? "Belum ada barang terdaftar di lokasi ini. Daftarkan lewat Mapping Hub → Ketersediaan Farmasi."
                : "Tidak ada stok di lokasi ini."}
            </p>
          ) : tampil.length === 0 ? (
            <p className="px-2 py-8 text-center text-xs text-muted-foreground">Tidak ada barang yang cocok.</p>
          ) : (
            <ul className="relative -mx-1 flex max-h-104 flex-col gap-1 overflow-y-auto px-1 py-0.5">
              {tampil.map((r) => {
                const kunci = kunciBarang(r);
                const n = dipilih.get(kunci) ?? 0;
                const sisa = tersedia(r);
                const boleh = bisaDitambah(r);
                return (
                  <li key={kunci}>
                    <button
                      type="button"
                      onClick={() => tambah(r)}
                      aria-disabled={!boleh}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg bg-white px-2.5 py-2 text-left transition-colors outline-none",
                        "hover:bg-emerald-50/60 focus-visible:ring-2 focus-visible:ring-emerald-600",
                        "aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:bg-white",
                        n > 0 && "ring-1 ring-emerald-200",
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-xs font-semibold">{r.nama}</span>
                        <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                          {r.kode} · {r.kategori}
                        </span>
                        {catatan?.get(kunci) && <span className="truncate text-[11px] font-medium text-amber-800 tabular-nums">{catatan.get(kunci)}</span>}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-0.5 text-[11px] tabular-nums">
                        {mode !== "penerimaan" ? (
                          <span className={cn(sisa === 0 ? "text-rose-700" : "text-foreground")}>
                            Tersedia <span className="font-semibold">{angka(sisa)}</span> {r.satuan}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Stok {angka(r.qty)} {r.satuan}
                          </span>
                        )}
                        {mode === "penerimaan" && r.hargaSatuan > 0 && <span className="text-muted-foreground">{rp(r.hargaSatuan)}</span>}
                        {mode !== "penerimaan" && r.qtyReserved > 0 && <span className="text-muted-foreground">{angka(r.qtyReserved)} direservasi</span>}
                        {mode !== "penerimaan" && r.batchLewat.length > 0 && <span className="text-rose-700">{angka(jumlahLewat(r))} kedaluwarsa</span>}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-md",
                          n > 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {n > 1 ? <span className="text-[11px] font-semibold tabular-nums">{n}</span> : n === 1 ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                      </span>
                      <span className="sr-only">
                        {mode === "transfer" && n > 0
                          ? "sudah ada di daftar"
                          : mode === "transfer" && sisa === 0
                            ? "tidak ada stok tersedia"
                            : n > 0
                              ? `sudah ${n} baris, tambah baris lagi`
                              : "tambah ke daftar"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {cocok.length > tampil.length && (
            <p className="text-center text-[11px] text-muted-foreground tabular-nums">
              Menampilkan {angka(tampil.length)} dari {angka(cocok.length)} — persempit dengan pencarian
            </p>
          )}
        </>
      )}
    </section>
  );
}
