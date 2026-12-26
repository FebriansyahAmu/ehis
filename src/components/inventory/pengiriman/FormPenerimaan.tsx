"use client";

// Form Penerimaan barang (/ehis-inventory/pengiriman/penerimaan/baru) — halaman sendiri, bukan
// modal: entri dari surat jalan bisa panjang. Simpan = DRAF (stok belum berubah); posting dari
// daftar/detail. Rekanan & lokasi tujuan = daftar radio (bukan dropdown); tanggal terima & ED =
// isian ketik (bukan date picker); jumlah = −/+ ; harga = teks numerik berformat rupiah.
// Barang yang sama boleh beberapa baris (beda batch/ED). Validasi: galat format tampil saat keluar
// dari isian; galat wajib tampil setelah mencoba menyimpan, fokus dipindah ke isian pertama yang
// salah. Enter di isian tidak mengirim form (hindari simpan tak sengaja saat mengetik).
// `?rekanan=<id>` (dari panel Rekanan) memilih rekanan lebih dulu; diabaikan bila nonaktif/tak ada.
// Komponen shadcn: Card · Button · Input · RadioGroup · Dialog · Spinner.

import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PackagePlus, Repeat, Save, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useCan } from "@/components/auth/Can";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import { useSession } from "@/contexts/SessionContext";
import { createReceipt } from "@/lib/api/inventory/receipt";
import type { InvStockRowDTO } from "@/lib/api/inventory/stock";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../beranda/berandaShared";
import { InputAngka, MEDAN_INPUT } from "../barang/InputAngka";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";
import { CocokkanBatch } from "./CocokkanBatch";
import InputTanggal from "./InputTanggal";
import KatalogBarang, { kunciBarang } from "./KatalogBarang";
import PilihLokasi from "./PilihLokasi";
import PilihRekanan from "./PilihRekanan";
import { BilahAksi, KepalaForm, fokusKe, radioPertama, useDaftarLokasi, useKatalog, useTahanKeluar } from "./formShared";
import { geserHari, hariIniYmd, hrefDaftar, labelSisaED, selisihHari } from "./pengirimanShared";

interface Baris {
  uid: number;
  item: InvStockRowDTO;
  qty: string;
  /** Rupiah, digit saja. */
  harga: string;
  batch: string;
  ed: string;
  edValid: boolean;
}

const galatQty = (b: Baris) => (Number(b.qty) > 0 ? null : "Jumlah harus lebih dari 0.");

/** Enter di isian teks tidak mengirim form (tombol Simpan tetap bisa dengan Enter/Spasi). */
function tahanEnter(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
}

export default function FormPenerimaan({ rekananAwal }: { rekananAwal?: string }) {
  const id = useId();
  const router = useRouter();
  const can = useCan();
  const boleh = can("inventory.pengiriman", "create");
  const { session } = useSession();
  const petugas = session?.namaTampil?.trim() || "—";

  const [vendorId, setVendorId] = useState(rekananAwal ?? "");
  const [vendorNama, setVendorNama] = useState("");
  const [tujuanId, setTujuanId] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [tanggalValid, setTanggalValid] = useState(true);
  const [noSj, setNoSj] = useState("");
  const [noPo, setNoPo] = useState("");
  const [baris, setBaris] = useState<Baris[]>([]);
  const [coba, setCoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);
  const [gantiKe, setGantiKe] = useState<string | null>(null);
  const uidRef = useRef(1);

  const { lokasi, galat: galatLokasi, ulang: ulangLokasi } = useDaftarLokasi();
  const katalog = useKatalog(tujuanId);
  const tujuan = lokasi?.find((l) => l.id === tujuanId) ?? null;

  const kotor = !tersimpan && (baris.length > 0 || vendorId !== (rekananAwal ?? "") || noSj.trim() !== "" || noPo.trim() !== "");
  useTahanKeluar(kotor);

  const dipilih = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of baris) m.set(kunciBarang(b.item), (m.get(kunciBarang(b.item)) ?? 0) + 1);
    return m;
  }, [baris]);
  const unit = baris.reduce((n, b) => n + (Number(b.qty) || 0), 0);
  const nilai = baris.reduce((n, b) => n + (Number(b.qty) || 0) * (Number(b.harga) || 0), 0);

  const hariIni = hariIniYmd();
  const tanggalMasaDepan = tanggal !== "" && selisihHari(tanggal, hariIni) > 0;
  const galat = {
    vendor: vendorId ? null : "Pilih rekanan yang mengirim barang.",
    tujuan: tujuanId ? null : "Pilih lokasi yang menerima barang.",
    tanggal: !tanggalValid || tanggalMasaDepan,
    baris: baris.length > 0 ? null : "Tambahkan minimal satu barang dari katalog.",
  };

  const tambah = (item: InvStockRowDTO) => {
    const uid = uidRef.current++;
    setBaris((p) => [...p, { uid, item, qty: "1", harga: "", batch: "", ed: "", edValid: true }]);
    fokusKe(() => document.getElementById(`${id}-b${uid}-qty`));
  };
  const ubah = (uid: number, patch: Partial<Baris>) => setBaris((p) => p.map((b) => (b.uid === uid ? { ...b, ...patch } : b)));
  const hapus = (uid: number) => setBaris((p) => p.filter((b) => b.uid !== uid));
  const gantiTujuan = (v: string) => {
    if (v === tujuanId) return;
    if (baris.length > 0) setGantiKe(v);
    else setTujuanId(v);
  };

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setCoba(true);
    if (galat.vendor) return fokusKe(() => radioPertama(`${id}-rekanan`));
    if (galat.tujuan) return fokusKe(() => radioPertama(`${id}-tujuan`));
    if (galat.tanggal) return fokusKe(() => document.getElementById(`${id}-tanggal`));
    if (galat.baris) return fokusKe(() => document.getElementById(`${id}-katalog`)?.querySelector("input"));
    const salah = baris.find((b) => galatQty(b) || !b.edValid);
    if (salah) return fokusKe(() => document.getElementById(`${id}-b${salah.uid}-${galatQty(salah) ? "qty" : "ed"}`));

    setSibuk(true);
    try {
      const dto = await createReceipt({
        vendorId,
        toLocationId: tujuanId,
        tanggal: tanggal || hariIniYmd(),
        noSuratJalan: noSj.trim() || undefined,
        noPo: noPo.trim() || undefined,
        lines: baris.map((b) => ({
          itemJenis: b.item.itemJenis,
          itemId: b.item.itemId,
          batchNo: b.batch.trim() || undefined,
          expiryDate: b.ed || undefined,
          qty: Number(b.qty),
          hargaBeli: b.harga ? Number(b.harga) : undefined,
        })),
      });
      setTersimpan(true);
      toast.success("Draf penerimaan dibuat", `${dto.noDokumen} — periksa lalu posting untuk menambah stok`);
      router.push(hrefDaftar("penerimaan", dto.id));
    } catch (err) {
      toast.error("Gagal menyimpan penerimaan", err instanceof ApiError ? err.message : undefined);
      setSibuk(false);
    }
  }

  if (!boleh) {
    return (
      <div className="p-4 sm:p-5">
        <KosongData ikon={ShieldAlert} judul="Tanpa izin membuat penerimaan" deskripsi="Hubungi admin untuk mendapat izin Pengiriman (buat)." />
      </div>
    );
  }

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <KepalaForm
        judulId={`${id}-judul`}
        ikon={PackagePlus}
        judul="Penerimaan barang"
        deskripsi="Catat barang dari rekanan sebagai draf — stok bertambah setelah draf diposting"
        hrefKembali={hrefDaftar("penerimaan")}
        kotor={kotor}
      />

      <form aria-labelledby={`${id}-judul`} noValidate onSubmit={kirim} onKeyDown={tahanEnter} className="flex flex-col gap-4">
        <Card className={KARTU}>
          <section aria-labelledby={`${id}-dok`} className="flex flex-col gap-4 p-4">
            <h2 id={`${id}-dok`} className="text-sm font-semibold">
              Dokumen
            </h2>
            <div className="grid gap-4 lg:grid-cols-2">
              <PilihRekanan
                id={`${id}-rekanan`}
                value={vendorId}
                onChange={(v, n) => {
                  setVendorId(v);
                  setVendorNama(n);
                }}
                galat={coba ? galat.vendor : null}
                onMuat={(aktif) => {
                  if (!vendorId) return;
                  const v = aktif.find((x) => x.id === vendorId);
                  if (!v) {
                    setVendorId("");
                    setVendorNama("");
                  } else if (!vendorNama) setVendorNama(v.nama);
                }}
              />
              <PilihLokasi
                id={`${id}-tujuan`}
                legend="Lokasi tujuan"
                lokasi={lokasi}
                galatMuat={galatLokasi}
                onUlang={ulangLokasi}
                value={tujuanId}
                onChange={gantiTujuan}
                galat={coba ? galat.tujuan : null}
              />
            </div>
            <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Medan id={`${id}-sj`} label="No. surat jalan" petunjuk="Opsional">
                <Input
                  id={`${id}-sj`}
                  value={noSj}
                  onChange={(e) => setNoSj(e.target.value)}
                  maxLength={60}
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby={`${id}-sj-petunjuk`}
                  className={MEDAN_INPUT}
                />
              </Medan>
              <Medan id={`${id}-po`} label="No. pesanan (PO)" petunjuk="Opsional">
                <Input
                  id={`${id}-po`}
                  value={noPo}
                  onChange={(e) => setNoPo(e.target.value)}
                  maxLength={60}
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby={`${id}-po-petunjuk`}
                  className={MEDAN_INPUT}
                />
              </Medan>
              <InputTanggal
                id={`${id}-tanggal`}
                label="Tanggal terima"
                petunjuk="Kosong = hari ini · contoh 30/06/2027"
                value={tanggal}
                onChange={(v, ok) => {
                  setTanggal(v);
                  setTanggalValid(ok);
                }}
                pintasan={[
                  { label: "Hari ini", ymd: hariIni },
                  { label: "Kemarin", ymd: geserHari(hariIni, -1) },
                ]}
                galatLuar={tanggalMasaDepan ? "Tanggal terima tidak boleh setelah hari ini." : null}
                info={(ymd) => (selisihHari(hariIni, ymd) > 30 ? { teks: "lebih dari 30 hari lalu", nada: "amber" } : null)}
              />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-medium text-muted-foreground">Petugas</span>
                <span className="-mt-1 text-[10.5px] text-muted-foreground/80">Dari akun yang masuk</span>
                <p className="flex h-8 items-center truncate rounded-lg bg-slate-50 px-2.5 text-xs font-medium">{petugas}</p>
              </div>
            </div>
          </section>
        </Card>

        <Card className={KARTU}>
          <section aria-labelledby={`${id}-brg`} className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id={`${id}-brg`} className="text-sm font-semibold">
                Barang diterima
              </h2>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {angka(baris.length)} baris · {angka(unit)} unit · {rp(nilai)}
              </p>
            </div>
            <div className="@container">
              <div className="grid items-start gap-3 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <div id={`${id}-katalog`} className="min-w-0">
                  <KatalogBarang
                    mode="penerimaan"
                    lokasiNama={tujuan?.nama ?? null}
                    rows={katalog.rows}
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
                    {coba && galat.baris ? galat.baris : "Klik barang di katalog untuk menambahkannya ke penerimaan."}
                  </p>
                ) : (
                  <ol className="flex min-w-0 flex-col gap-2">
                    {baris.map((b, i) => (
                      <KartuBaris key={b.uid} idDasar={`${id}-b${b.uid}`} no={i + 1} b={b} coba={coba} hariIni={hariIni} onUbah={(p) => ubah(b.uid, p)} onHapus={() => hapus(b.uid)} />
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </section>
        </Card>

        <BilahAksi>
          <p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground tabular-nums">
            {vendorNama || "Rekanan belum dipilih"} → {tujuan?.nama ?? "tujuan belum dipilih"} · {angka(baris.length)} baris · {rp(nilai)}
          </p>
          <Button type="submit" size="xs" aria-disabled={sibuk} className="aria-disabled:cursor-wait aria-disabled:opacity-60">
            {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <Save aria-hidden="true" />}
            {sibuk ? "Menyimpan…" : "Simpan draf"}
          </Button>
        </BilahAksi>
      </form>

      <KonfirmasiDialog
        open={gantiKe !== null}
        onBatal={() => setGantiKe(null)}
        nada="amber"
        ikon={Repeat}
        judul="Ganti lokasi tujuan?"
        utama={{
          label: "Ganti & kosongkan barang",
          ikon: Repeat,
          onClick: () => {
            if (gantiKe) setTujuanId(gantiKe);
            setBaris([]);
            setGantiKe(null);
          },
        }}
        labelBatal="Tetap di lokasi ini"
      >
        <p className="text-xs/relaxed text-muted-foreground">
          Katalog mengikuti lokasi tujuan, jadi {angka(baris.length)} baris barang yang sudah diisi akan dikosongkan.
        </p>
      </KonfirmasiDialog>
    </div>
  );
}

function Medan({ id, label, petunjuk, children }: { id: string; label: string; petunjuk: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-[11px] font-medium text-muted-foreground">
        {label}
      </label>
      <span id={`${id}-petunjuk`} className="-mt-1 text-[10.5px] text-muted-foreground/80">
        {petunjuk}
      </span>
      {children}
    </div>
  );
}

function KartuBaris({
  idDasar,
  no,
  b,
  coba,
  hariIni,
  onUbah,
  onHapus,
}: {
  idDasar: string;
  no: number;
  b: Baris;
  coba: boolean;
  hariIni: string;
  onUbah: (p: Partial<Baris>) => void;
  onHapus: () => void;
}) {
  const gq = coba ? galatQty(b) : null;
  const subtotal = (Number(b.qty) || 0) * (Number(b.harga) || 0);
  return (
    <li className="rounded-xl bg-slate-50 p-3">
      <fieldset className="flex min-w-0 flex-col gap-2.5">
        <legend className="sr-only">
          Baris {no}: {b.item.nama}
        </legend>
        <div className="flex items-start gap-2">
          <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-white text-[11px] font-semibold text-muted-foreground tabular-nums">
            {no}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">{b.item.nama}</p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {b.item.kode} · {b.item.satuan}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon-xs" onClick={onHapus} aria-label={`Hapus baris ${no}: ${b.item.nama}`} className="text-muted-foreground hover:text-rose-700">
            <Trash2 aria-hidden="true" />
          </Button>
        </div>

        <div className="grid items-start gap-2.5 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={`${idDasar}-qty`} className="text-[11px] font-medium text-muted-foreground">
              Jumlah ({b.item.satuan}) <span aria-hidden="true">*</span>
            </label>
            <InputAngka
              id={`${idDasar}-qty`}
              label={`jumlah ${b.item.nama}`}
              value={b.qty}
              onChange={(v) => onUbah({ qty: v })}
              min={1}
              required
              enterKeyHint="next"
              aria-invalid={gq ? true : undefined}
              aria-describedby={gq ? `${idDasar}-qty-galat` : undefined}
            />
            {gq && (
              <p id={`${idDasar}-qty-galat`} className="text-[11px] text-rose-700">
                {gq}
              </p>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={`${idDasar}-harga`} className="text-[11px] font-medium text-muted-foreground">
              Harga beli per {b.item.satuan}
            </label>
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11px] text-muted-foreground">
                Rp
              </span>
              <Input
                id={`${idDasar}-harga`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="next"
                maxLength={15}
                value={b.harga ? angka(Number(b.harga)) : ""}
                onChange={(e) => onUbah({ harga: e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "") })}
                placeholder={b.item.hargaSatuan > 0 ? angka(b.item.hargaSatuan) : "0"}
                aria-describedby={b.item.hargaSatuan > 0 ? `${idDasar}-harga-petunjuk` : undefined}
                className={cn(MEDAN_INPUT, "pl-8 text-right tabular-nums")}
              />
            </div>
            {b.item.hargaSatuan > 0 && (
              <span id={`${idDasar}-harga-petunjuk`} className="text-[10.5px] text-muted-foreground/80">
                Harga master {rp(b.item.hargaSatuan)}
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={`${idDasar}-batch`} className="text-[11px] font-medium text-muted-foreground">
              No. batch
            </label>
            <span id={`${idDasar}-batch-petunjuk`} className="-mt-1 text-[10.5px] text-muted-foreground/80">
              Kosong = dibuat dari ED
            </span>
            <Input
              id={`${idDasar}-batch`}
              value={b.batch}
              onChange={(e) => onUbah({ batch: e.target.value.toUpperCase() })}
              maxLength={60}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="next"
              aria-describedby={`${idDasar}-batch-petunjuk`}
              className={cn(MEDAN_INPUT, "tabular-nums")}
            />
          </div>
          <InputTanggal
            id={`${idDasar}-ed`}
            label="Kedaluwarsa (ED)"
            petunjuk="Contoh 06/2027 (akhir bulan) atau 30/06/2027"
            bolehBulan
            value={b.ed}
            onChange={(v, ok) => onUbah({ ed: v, edValid: ok })}
            info={(ymd) => {
              const n = selisihHari(ymd, hariIni);
              return { teks: labelSisaED(ymd, hariIni), nada: n < 0 ? "rose" : n <= 90 ? "amber" : undefined };
            }}
          />
        </div>
        {b.batch.trim() && b.ed && <CocokkanBatch item={b.item} batchNo={b.batch} kedaluwarsa={b.ed} />}
        {subtotal > 0 && (
          <p className="text-right text-[11px] text-muted-foreground tabular-nums">
            Subtotal <span className="font-semibold text-foreground">{rp(subtotal)}</span>
          </p>
        )}
      </fieldset>
    </li>
  );
}
