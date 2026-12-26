"use client";

// Form Transfer antar lokasi (/ehis-inventory/pengiriman/transfer/baru) — halaman sendiri, bukan
// modal. Simpan = DRAF yang langsung MERESERVASI stok di sumber (tidak bisa dipakai lokasi itu
// sampai diposting / dibatalkan); posting memindahkan stok dengan FEFO. Sumber & tujuan = kartu
// radio (tujuan tak bisa sama dengan sumber); katalog = stok TERSEDIA sumber; jumlah −/+ dengan
// tombol "Semua" dan batas tersedia. Validasi seperti form Penerimaan (fokus ke isian pertama yang
// salah setelah mencoba menyimpan); Enter di isian tidak mengirim form.
// Komponen shadcn: Card · Button · RadioGroup · Dialog · Spinner.

import { useId, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowRightLeft, Repeat, Save, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { useCan } from "@/components/auth/Can";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import { useSession } from "@/contexts/SessionContext";
import { createTransfer } from "@/lib/api/inventory/transfer";
import type { InvStockRowDTO } from "@/lib/api/inventory/stock";
import { ApiError } from "@/lib/api/client";
import { tanggalKalender } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka } from "../beranda/berandaShared";
import { InputAngka } from "../barang/InputAngka";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";
import KatalogBarang, { bisaDipindah, kunciBarang, tersedia } from "./KatalogBarang";
import PilihLokasi from "./PilihLokasi";
import { BilahAksi, KepalaForm, fokusKe, radioPertama, useDaftarLokasi, useKatalog, useTahanKeluar } from "./formShared";
import { hrefDaftar } from "./pengirimanShared";

const BERLAKU = "berlaku";

interface Baris {
  item: InvStockRowDTO;
  qty: string;
  batchLewat: string | null;
}

const maksPindah = (b: Baris): number => bisaDipindah(b.item, b.batchLewat);

const opsiPindah = ({ item }: Baris) => [
  ...(tersedia(item) > 0 ? [{ nilai: BERLAKU, label: `Yang masih berlaku, ${angka(tersedia(item))} ${item.satuan}` }] : []),
  ...item.batchLewat.map(({ batchNo, kedaluwarsa, qty }) => ({
    nilai: batchNo, label: `Batch ${batchNo}, kedaluwarsa ${tanggalKalender(kedaluwarsa)}, ${angka(qty)} ${item.satuan}`,
  })),
];

function galatQty(b: Baris): string | null {
  const n = Number(b.qty);
  if (!(n > 0)) return "Jumlah harus lebih dari 0.";
  const maks = maksPindah(b);
  if (n > maks) return `Melebihi stok tersedia (${angka(maks)} ${b.item.satuan}).`;
  return null;
}

function tahanEnter(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
}

export default function FormTransfer() {
  const id = useId();
  const router = useRouter();
  const can = useCan();
  const boleh = can("inventory.pengiriman", "create");
  const { session } = useSession();
  const petugas = session?.namaTampil?.trim() || "—";

  const [dariId, setDariId] = useState("");
  const [keId, setKeId] = useState("");
  const [baris, setBaris] = useState<Baris[]>([]);
  const [coba, setCoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);
  const [gantiKe, setGantiKe] = useState<string | null>(null);

  const { lokasi, galat: galatLokasi, ulang: ulangLokasi } = useDaftarLokasi({ denganRuangan: true });
  const katalog = useKatalog(dariId);
  // Hanya stok yang ada; yang seluruhnya direservasi tetap tampil tapi tak bisa dipilih.
  const katalogStok = useMemo(() => katalog.rows?.filter((r) => r.qty > 0) ?? null, [katalog.rows]);
  const dari = lokasi?.find((l) => l.id === dariId) ?? null;
  const ke = lokasi?.find((l) => l.id === keId) ?? null;

  const kotor = !tersimpan && (baris.length > 0 || dariId !== "" || keId !== "");
  useTahanKeluar(kotor);

  const dipilih = useMemo(() => new Map(baris.map((b): [string, number] => [kunciBarang(b.item), 1])), [baris]);
  const unit = baris.reduce((n, b) => n + (Number(b.qty) || 0), 0);

  const galat = {
    dari: dariId ? null : "Pilih lokasi asal barang.",
    ke: !keId ? "Pilih lokasi yang menerima barang." : keId === dariId ? "Tujuan tidak boleh sama dengan sumber." : null,
    baris: baris.length > 0 ? null : "Tambahkan minimal satu barang dari katalog sumber.",
  };

  const tambah = (item: InvStockRowDTO) => {
    setBaris((p) => (p.some((b) => kunciBarang(b.item) === kunciBarang(item)) ? p : [...p, { item, qty: "1", batchLewat: tersedia(item) > 0 ? null : item.batchLewat[0]?.batchNo ?? null }]));
    fokusKe(() => document.getElementById(`${id}-q-${kunciBarang(item)}`));
  };
  const ubah = (kunci: string, qty: string) => setBaris((p) => p.map((b) => (kunciBarang(b.item) === kunci ? { ...b, qty } : b)));
  const pilihBatch = (kunci: string, nilai: string) => setBaris((p) => p.map((b) => {
    if (kunciBarang(b.item) !== kunci) return b;
    const pilihan = { ...b, batchLewat: nilai === BERLAKU ? null : nilai };
    return { ...pilihan, qty: String(Math.min(Number(b.qty) || 1, maksPindah(pilihan))) };
  }));
  const hapus = (kunci: string) => setBaris((p) => p.filter((b) => kunciBarang(b.item) !== kunci));
  const gantiDari = (v: string) => {
    if (v === dariId) return;
    if (baris.length > 0) {
      setGantiKe(v);
      return;
    }
    setDariId(v);
    if (keId === v) setKeId("");
  };

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setCoba(true);
    if (galat.dari) return fokusKe(() => radioPertama(`${id}-dari`));
    if (galat.ke) return fokusKe(() => radioPertama(`${id}-ke`));
    if (galat.baris) return fokusKe(() => document.getElementById(`${id}-katalog`)?.querySelector("input"));
    const salah = baris.find((b) => galatQty(b));
    if (salah) return fokusKe(() => document.getElementById(`${id}-q-${kunciBarang(salah.item)}`));

    setSibuk(true);
    try {
      const dto = await createTransfer({
        fromLocationId: dariId,
        toLocationId: keId,
        lines: baris.map((b) => ({ itemJenis: b.item.itemJenis, itemId: b.item.itemId, batchNo: b.batchLewat ?? undefined, qty: Number(b.qty) })),
      });
      setTersimpan(true);
      toast.success("Draf transfer dibuat", `${dto.noDokumen} — stok di ${dto.fromLocationNama} direservasi sampai diposting`);
      router.push(hrefDaftar("transfer", dto.id));
    } catch (err) {
      toast.error("Gagal menyimpan transfer", err instanceof ApiError ? err.message : undefined);
      setSibuk(false);
    }
  }

  if (!boleh) {
    return (
      <div className="p-4 sm:p-5">
        <KosongData ikon={ShieldAlert} judul="Tanpa izin membuat transfer" deskripsi="Hubungi admin untuk mendapat izin Pengiriman (buat)." />
      </div>
    );
  }

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <KepalaForm
        judulId={`${id}-judul`}
        ikon={ArrowRightLeft}
        judul="Transfer antar lokasi"
        deskripsi="Pindahkan stok antar gudang / depo — draf mereservasi stok sumber, posting memindahkannya (FEFO)"
        hrefKembali={hrefDaftar("transfer")}
        kotor={kotor}
      />

      <form aria-labelledby={`${id}-judul`} noValidate onSubmit={kirim} onKeyDown={tahanEnter} className="flex flex-col gap-4">
        <Card className={KARTU}>
          <section aria-labelledby={`${id}-rute`} className="flex flex-col gap-4 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`${id}-rute`} className="text-sm font-semibold">
                Rute
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Petugas: <span className="font-medium text-foreground">{petugas}</span>
              </p>
            </div>
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <PilihLokasi
                id={`${id}-dari`}
                legend="Dari (sumber)"
                lokasi={lokasi}
                galatMuat={galatLokasi}
                onUlang={ulangLokasi}
                value={dariId}
                onChange={gantiDari}
                galat={coba ? galat.dari : null}
              />
              <ArrowRight aria-hidden="true" className="hidden size-4 self-center text-muted-foreground lg:block" />
              <PilihLokasi
                id={`${id}-ke`}
                legend="Ke (tujuan)"
                lokasi={lokasi}
                galatMuat={galatLokasi}
                onUlang={ulangLokasi}
                value={keId}
                onChange={setKeId}
                nonaktif={dariId ? { id: dariId, alasan: "Sama dengan sumber" } : null}
                galat={coba ? galat.ke : null}
              />
            </div>
          </section>
        </Card>

        <Card className={KARTU}>
          <section aria-labelledby={`${id}-brg`} className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id={`${id}-brg`} className="text-sm font-semibold">
                Barang dipindahkan
              </h2>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {angka(baris.length)} barang · {angka(unit)} unit
              </p>
            </div>
            <div className="@container">
              <div className="grid items-start gap-3 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <div id={`${id}-katalog`} className="min-w-0">
                  <KatalogBarang
                    mode="transfer"
                    lokasiNama={dari?.nama ?? null}
                    rows={katalogStok}
                    galat={katalog.galat}
                    onUlang={katalog.ulang}
                    dipilih={dipilih}
                    onTambah={tambah}
                  />
                </div>
                {baris.length === 0 ? (
                  <p
                    className={cn(
                      "rounded-xl border border-dashed px-4 py-10 text-center text-xs",
                      coba && galat.baris ? "border-rose-300 text-rose-700" : "border-slate-200 text-muted-foreground",
                    )}
                  >
                    {coba && galat.baris ? galat.baris : "Klik barang di katalog sumber untuk menambahkannya."}
                  </p>
                ) : (
                  <ol className="flex min-w-0 flex-col gap-2">
                    {baris.map((b, i) => {
                      const kunci = kunciBarang(b.item);
                      const idQty = `${id}-q-${kunci}`;
                      const gq = galatQty(b);
                      // Melebihi stok langsung terlihat (bukan menunggu simpan) karena batasnya jelas.
                      const tampilGalat = gq && (coba || Number(b.qty) > maksPindah(b)) ? gq : null;
                      const maks = maksPindah(b);
                      return (
                        <li key={kunci} className="rounded-xl bg-slate-50 p-3">
                          <fieldset className="flex min-w-0 flex-col gap-2">
                            <legend className="sr-only">
                              Baris {i + 1}: {b.item.nama}
                            </legend>
                            <div className="flex items-start gap-2">
                              <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-white text-[11px] font-semibold text-muted-foreground tabular-nums">
                                {i + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold">{b.item.nama}</p>
                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                  {b.item.kode} · tersedia {angka(maks)} {b.item.satuan}
                                </p>
                              </div>
                              <Button type="button" variant="ghost" size="icon-xs" onClick={() => hapus(kunci)} aria-label={`Hapus baris ${i + 1}: ${b.item.nama}`} className="text-muted-foreground hover:text-rose-700">
                                <Trash2 aria-hidden="true" />
                              </Button>
                            </div>
                            {b.item.batchLewat.length > 0 && (
                              <PilihanIsian
                                judul="Yang dipindahkan"
                                opsi={opsiPindah(b)}
                                nilai={b.batchLewat ?? BERLAKU}
                                onUbah={(nilai) => pilihBatch(kunci, nilai)}
                                ket={b.batchLewat ? "Pindahkan ke gudang untuk dipisahkan dan dimusnahkan, bukan untuk dipakai" : undefined}
                                kolom="grid-cols-1"
                              />
                            )}
                            <div className="flex flex-wrap items-end gap-2">
                              <div className="flex w-56 max-w-full flex-col gap-1">
                                <label htmlFor={idQty} className="text-[11px] font-medium text-muted-foreground">
                                  Jumlah ({b.item.satuan}) <span aria-hidden="true">*</span>
                                </label>
                                <InputAngka
                                  id={idQty}
                                  label={`jumlah ${b.item.nama}`}
                                  value={b.qty}
                                  onChange={(v) => ubah(kunci, v)}
                                  min={1}
                                  required
                                  enterKeyHint="next"
                                  aria-invalid={tampilGalat ? true : undefined}
                                  aria-describedby={tampilGalat ? `${idQty}-galat` : undefined}
                                />
                              </div>
                              <Button type="button" variant="ghost" size="xs" onClick={() => ubah(kunci, String(maks))} className="text-emerald-800">
                                Semua ({angka(maks)})
                              </Button>
                            </div>
                            {tampilGalat && (
                              <p id={`${idQty}-galat`} className="text-[11px] text-rose-700">
                                {tampilGalat}
                              </p>
                            )}
                          </fieldset>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          </section>
        </Card>

        <BilahAksi>
          <p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground tabular-nums">
            {dari?.nama ?? "Sumber belum dipilih"} → {ke?.nama ?? "tujuan belum dipilih"} · {angka(baris.length)} barang · {angka(unit)} unit
          </p>
          <Button type="submit" size="xs" aria-disabled={sibuk} className="aria-disabled:cursor-wait aria-disabled:opacity-60">
            {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <Save aria-hidden="true" />}
            {sibuk ? "Menyimpan…" : "Simpan draf & reservasi"}
          </Button>
        </BilahAksi>
      </form>

      <KonfirmasiDialog
        open={gantiKe !== null}
        onBatal={() => setGantiKe(null)}
        nada="amber"
        ikon={Repeat}
        judul="Ganti lokasi sumber?"
        utama={{
          label: "Ganti & kosongkan barang",
          ikon: Repeat,
          onClick: () => {
            if (gantiKe) {
              setDariId(gantiKe);
              if (keId === gantiKe) setKeId("");
            }
            setBaris([]);
            setGantiKe(null);
          },
        }}
        labelBatal="Tetap di lokasi ini"
      >
        <p className="text-xs/relaxed text-muted-foreground">
          Katalog mengikuti stok lokasi sumber, jadi {angka(baris.length)} barang yang sudah dipilih akan dikosongkan.
        </p>
      </KonfirmasiDialog>
    </div>
  );
}
