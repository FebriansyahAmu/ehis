"use client";

// Form permintaan Distribusi (/ehis-inventory/distribusi/baru) — halaman sendiri, bukan modal.
// Ajukan = permintaan berstatus diajukan yang langsung MERESERVASI stok pemberi (tak terpakai unit
// lain sampai diproses / dibatalkan). Unit peminta & pemberi = kartu radio (tak boleh sama).
// Katalog = stok TERSEDIA pemberi; bila unit peminta dipilih, stoknya ikut dimuat untuk:
//   • penanda barang yang sudah di bawah titik pesan ulang + "Tambahkan semua",
//   • saran jumlah per baris "Isi sampai maks" (maks peminta − stok peminta, dibatasi tersedia).
// `?salin=<id>` mengisi rute & barang dari permintaan lain (amprahan rutin); barang yang stoknya
// habis dilewati dan jumlah disesuaikan ke stok tersedia, dengan keterangan.
// Daftar barang diminta: terbaru di atas, 4 per halaman (nomor baris = urutan ditambahkan, tetap).
// Menambah barang / validasi gagal pindah ke halaman barang itu; baris salah di halaman lain
// ditunjukkan lewat tombol "Periksa N baris lain".
// Validasi saat mengajukan, fokus ke isian salah pertama; Enter di isian tidak mengirim form.
// Komponen shadcn: Card · Button · RadioGroup · Dialog · Spinner · Skeleton · Alert.

import { useEffect, useId, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpToLine, ChevronLeft, ChevronRight, ListPlus, Repeat, Send, Share2, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useCan } from "@/components/auth/Can";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { KerangkaDaftar, KosongData } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { useSession } from "@/contexts/SessionContext";
import { createDistribusi, getDistribusi } from "@/lib/api/inventory/distribusi";
import { listInvStock, type InvStockRowDTO } from "@/lib/api/inventory/stock";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka } from "../beranda/berandaShared";
import { InputAngka } from "../barang/InputAngka";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";
import KatalogBarang, { kunciBarang, tersedia } from "../pengiriman/KatalogBarang";
import PilihLokasi from "../pengiriman/PilihLokasi";
import { BilahAksi, KepalaForm, fokusKe, radioPertama, useDaftarLokasi, useKatalog, useTahanKeluar } from "../pengiriman/formShared";
import { HREF_DAFTAR, hrefDaftar, perluPesan, saranMinta } from "./distribusiShared";

interface Baris {
  item: InvStockRowDTO;
  qty: string;
}

const PER_HAL = 4;

interface BarisUrut {
  b: Baris;
  /** Urutan ditambahkan (1 = paling awal). */
  no: number;
}

/** Terbaru dulu. */
const urutkan = (baris: readonly Baris[]): BarisUrut[] => baris.map((b, i) => ({ b, no: i + 1 })).reverse();

type Salin =
  | { status: "memuat" }
  | { status: "galat"; pesan: string }
  | { status: "selesai"; no: string; dilewati: string[]; disesuaikan: number };

function galatQty(b: Baris): string | null {
  const n = Number(b.qty);
  if (!(n > 0)) return "Jumlah harus lebih dari 0.";
  const maks = tersedia(b.item);
  if (n > maks) return `Melebihi stok tersedia di pemberi (${angka(maks)} ${b.item.satuan}).`;
  return null;
}

function tahanEnter(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
}

export default function FormDistribusi({ salinId }: { salinId?: string }) {
  const id = useId();
  const router = useRouter();
  const can = useCan();
  const boleh = can("inventory.distribusi", "create");
  const { session } = useSession();
  const pemohon = session?.namaTampil?.trim() || "—";

  const [keId, setKeId] = useState("");
  const [dariId, setDariId] = useState("");
  const [baris, setBaris] = useState<Baris[]>([]);
  const [coba, setCoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);
  const [gantiDari, setGantiDari] = useState<string | null>(null);
  const [salin, setSalin] = useState<Salin | null>(salinId ? { status: "memuat" } : null);
  const [hal, setHal] = useState(0);

  const { lokasi, galat: galatLokasi, ulang: ulangLokasi } = useDaftarLokasi();
  const katalog = useKatalog(dariId);
  const stokPeminta = useKatalog(keId);
  // Hanya barang yang ada stoknya; yang seluruhnya direservasi tetap tampil tapi tak bisa dipilih.
  const katalogStok = useMemo(() => katalog.rows?.filter((r) => r.qty > 0) ?? null, [katalog.rows]);
  const petaPeminta = useMemo(() => new Map((stokPeminta.rows ?? []).map((r): [string, InvStockRowDTO] => [kunciBarang(r), r])), [stokPeminta.rows]);
  const ke = lokasi?.find((l) => l.id === keId) ?? null;
  const dari = lokasi?.find((l) => l.id === dariId) ?? null;

  // Salin permintaan lain: rute + barang yang masih tersedia di pemberi (jumlah dibatasi tersedia).
  useEffect(() => {
    if (!salinId) return;
    const ac = new AbortController();
    (async () => {
      try {
        const d = await getDistribusi(salinId, ac.signal);
        const stok = await listInvStock(d.fromLocationId, ac.signal);
        if (ac.signal.aborted) return;
        const peta = new Map(stok.map((r): [string, InvStockRowDTO] => [kunciBarang(r), r]));
        const hasil: Baris[] = [];
        const dilewati: string[] = [];
        let disesuaikan = 0;
        for (const l of d.lines) {
          const r = peta.get(`${l.itemJenis}:${l.itemId}`);
          const maks = r ? tersedia(r) : 0;
          if (!r || maks <= 0) {
            dilewati.push(l.nama);
            continue;
          }
          if (hasil.some((b) => kunciBarang(b.item) === kunciBarang(r))) continue;
          if (l.qtyMinta > maks) disesuaikan++;
          hasil.push({ item: r, qty: String(Math.min(l.qtyMinta, maks)) });
        }
        setKeId(d.toLocationId);
        setDariId(d.fromLocationId);
        setBaris(hasil);
        setSalin({ status: "selesai", no: d.noDokumen, dilewati, disesuaikan });
      } catch (e) {
        if (!ac.signal.aborted) setSalin({ status: "galat", pesan: pesanGalat(e) });
      }
    })();
    return () => ac.abort();
  }, [salinId]);

  const kotor = !tersimpan && (baris.length > 0 || dariId !== "" || keId !== "");
  useTahanKeluar(kotor);

  const dipilih = useMemo(() => new Map(baris.map((b): [string, number] => [kunciBarang(b.item), 1])), [baris]);
  const unit = baris.reduce((n, b) => n + (Number(b.qty) || 0), 0);

  // Paginasi daftar barang diminta (halaman dijepit di sini, bukan lewat efek, saat baris berkurang).
  const urut = useMemo(() => urutkan(baris), [baris]);
  const jmlHal = Math.max(1, Math.ceil(urut.length / PER_HAL));
  const halAman = Math.min(hal, jmlHal - 1);
  const awal = halAman * PER_HAL;
  const halIni = urut.slice(awal, awal + PER_HAL);
  const tampakSalah = (b: Baris) => !!galatQty(b) && (coba || Number(b.qty) > tersedia(b.item));
  const salahLain = urut.filter((x, pos) => Math.floor(pos / PER_HAL) !== halAman && tampakSalah(x.b));

  /** Pindah ke halaman baris ber-kunci itu lalu fokus ke jumlahnya. */
  const keBaris = (kunci: string, daftar: readonly BarisUrut[] = urut) => {
    const pos = daftar.findIndex((x) => kunciBarang(x.b.item) === kunci);
    if (pos >= 0) setHal(Math.floor(pos / PER_HAL));
    fokusKe(() => document.getElementById(`${id}-q-${kunci}`));
  };

  // Barang yang sudah pada / di bawah ROP di unit peminta dan tersedia di pemberi.
  const { perlu, catatan } = useMemo(() => {
    const perlu: InvStockRowDTO[] = [];
    const catatan = new Map<string, string>();
    if (!ke) return { perlu, catatan };
    for (const r of katalogStok ?? []) {
      const p = petaPeminta.get(kunciBarang(r));
      if (!p || !perluPesan(p)) continue;
      catatan.set(kunciBarang(r), `${ke.nama}: stok ${angka(p.qty)} ≤ titik pesan ulang ${angka(p.reorderPoint)}`);
      if (tersedia(r) > 0 && !dipilih.has(kunciBarang(r))) perlu.push(r);
    }
    return { perlu, catatan };
  }, [ke, katalogStok, petaPeminta, dipilih]);

  const galat = {
    ke: keId ? null : "Pilih unit yang meminta barang.",
    dari: !dariId ? "Pilih gudang atau depo yang memberi barang." : dariId === keId ? "Pemberi tidak boleh sama dengan unit peminta." : null,
    baris: baris.length > 0 ? null : "Tambahkan minimal satu barang dari katalog pemberi.",
  };

  const tambah = (item: InvStockRowDTO) => {
    const kunci = kunciBarang(item);
    if (baris.some((b) => kunciBarang(b.item) === kunci)) return keBaris(kunci);
    const semua = [...baris, { item, qty: "1" }];
    setBaris(semua);
    keBaris(kunci, urutkan(semua)); // terbaru = halaman pertama
  };
  const tambahPerlu = () => {
    const baru = perlu
      .filter((r) => !baris.some((b) => kunciBarang(b.item) === kunciBarang(r)))
      .map((r): Baris => {
        const s = saranMinta(petaPeminta.get(kunciBarang(r)), tersedia(r));
        return { item: r, qty: s && s > 0 ? String(s) : "" };
      });
    if (baru.length === 0) return;
    const semua = [...baris, ...baru];
    setBaris(semua);
    // Fokus ke jumlah teratas yang masih kosong (maks belum diatur), atau barang terbaru.
    const daftar = urutkan(semua);
    const sasaran = daftar.find((x) => x.b.qty === "") ?? daftar[0];
    keBaris(kunciBarang(sasaran.b.item), daftar);
  };
  const ubah = (kunci: string, qty: string) => setBaris((p) => p.map((b) => (kunciBarang(b.item) === kunci ? { ...b, qty } : b)));
  const hapus = (kunci: string) => setBaris((p) => p.filter((b) => kunciBarang(b.item) !== kunci));
  const pilihDari = (v: string) => {
    if (v === dariId) return;
    if (baris.length > 0) setGantiDari(v);
    else setDariId(v);
  };

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setCoba(true);
    if (galat.ke) return fokusKe(() => radioPertama(`${id}-ke`));
    if (galat.dari) return fokusKe(() => radioPertama(`${id}-dari`));
    if (galat.baris) return fokusKe(() => document.getElementById(`${id}-katalog`)?.querySelector("input"));
    const salah = urut.find((x) => galatQty(x.b));
    if (salah) return keBaris(kunciBarang(salah.b.item));

    setSibuk(true);
    try {
      const dto = await createDistribusi({
        fromLocationId: dariId,
        toLocationId: keId,
        lines: baris.map((b) => ({ itemJenis: b.item.itemJenis, itemId: b.item.itemId, qtyMinta: Number(b.qty) })),
      });
      setTersimpan(true);
      toast.success("Permintaan diajukan", `${dto.noDokumen} — stok di ${dto.fromLocationNama} direservasi sampai diproses`);
      router.push(hrefDaftar(dto.id));
    } catch (err) {
      toast.error("Gagal mengajukan permintaan", err instanceof ApiError ? err.message : undefined);
      setSibuk(false);
    }
  }

  if (!boleh) {
    return (
      <div className="p-4 sm:p-5">
        <KosongData ikon={ShieldAlert} judul="Tanpa izin mengajukan permintaan" deskripsi="Hubungi admin untuk mendapat izin Distribusi (buat)." />
      </div>
    );
  }

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <KepalaForm
        judulId={`${id}-judul`}
        ikon={Share2}
        judul="Permintaan distribusi baru"
        deskripsi="Minta barang dari gudang atau depo farmasi — stok pemberi direservasi sampai permintaan diproses"
        hrefKembali={HREF_DAFTAR}
        labelKembali="Distribusi"
        kotor={kotor}
      />

      {salin?.status === "galat" && <GalatSederhana judul="Permintaan yang disalin gagal dimuat" pesan={salin.pesan} />}

      <form aria-labelledby={`${id}-judul`} noValidate onSubmit={kirim} onKeyDown={tahanEnter} className="flex flex-col gap-4">
        <p className="text-[11px] text-muted-foreground">
          Isian bertanda <span aria-hidden="true">*</span>
          <span className="sr-only">bintang</span> wajib diisi.
        </p>

        <Card className={KARTU}>
          <section aria-labelledby={`${id}-rute`} className="flex flex-col gap-4 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`${id}-rute`} className="text-sm font-semibold">
                Rute permintaan
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Pemohon: <span className="font-medium text-foreground">{pemohon}</span> · dari akun login
              </p>
            </div>
            {salin?.status === "memuat" ? (
              <KerangkaDaftar baris={2} tinggi="h-11" />
            ) : (
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <PilihLokasi
                  id={`${id}-ke`}
                  legend="Unit peminta (menerima barang)"
                  lokasi={lokasi}
                  galatMuat={galatLokasi}
                  onUlang={ulangLokasi}
                  value={keId}
                  onChange={setKeId}
                  nonaktif={dariId ? { id: dariId, alasan: "Dipilih sebagai pemberi" } : null}
                  galat={coba ? galat.ke : null}
                />
                <ArrowLeft aria-hidden="true" className="hidden size-4 self-center text-muted-foreground lg:block" />
                <PilihLokasi
                  id={`${id}-dari`}
                  legend="Diminta dari (pemberi)"
                  lokasi={lokasi}
                  galatMuat={galatLokasi}
                  onUlang={ulangLokasi}
                  value={dariId}
                  onChange={pilihDari}
                  nonaktif={keId ? { id: keId, alasan: "Dipilih sebagai unit peminta" } : null}
                  galat={coba ? galat.dari : null}
                />
              </div>
            )}
          </section>
        </Card>

        <Card className={KARTU}>
          <section aria-labelledby={`${id}-brg`} className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id={`${id}-brg`} className="text-sm font-semibold">
                Barang diminta
              </h2>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {angka(baris.length)} barang · {angka(unit)} unit
              </p>
            </div>

            {salin?.status === "selesai" && (
              <p role="status" className="rounded-xl bg-slate-50 px-3 py-2 text-[11px]/relaxed text-muted-foreground">
                Disalin dari <span className="font-medium text-foreground tabular-nums">{salin.no}</span>.
                {salin.dilewati.length > 0 && ` ${angka(salin.dilewati.length)} barang dilewati karena stok tersedia habis: ${salin.dilewati.join(", ")}.`}
                {salin.disesuaikan > 0 && ` ${angka(salin.disesuaikan)} jumlah dikurangi ke stok tersedia.`} Periksa jumlah sebelum mengajukan.
              </p>
            )}

            {ke && stokPeminta.galat && (
              <p className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                Stok {ke.nama} gagal dimuat — saran jumlah tidak tersedia.
                <Button type="button" variant="ghost" size="xs" onClick={stokPeminta.ulang} className="text-emerald-800">
                  Coba lagi
                </Button>
              </p>
            )}

            {ke && dari && perlu.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5">
                <p className="min-w-0 flex-1 basis-60 text-xs/relaxed text-amber-900">
                  <span className="font-semibold tabular-nums">{angka(perlu.length)} barang</span> di {ke.nama} sudah pada atau di bawah titik pesan ulang dan tersedia di{" "}
                  {dari.nama}.
                </p>
                <Button type="button" variant="secondary" size="xs" onClick={tambahPerlu} className="bg-white shadow-xs">
                  <ListPlus aria-hidden="true" />
                  Tambahkan semua
                </Button>
              </div>
            )}

            <div className="@container">
              <div className="grid items-start gap-3 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <div id={`${id}-katalog`} className="min-w-0">
                  <KatalogBarang
                    mode="distribusi"
                    lokasiNama={dari?.nama ?? null}
                    rows={katalogStok}
                    galat={katalog.galat}
                    onUlang={katalog.ulang}
                    dipilih={dipilih}
                    onTambah={tambah}
                    catatan={catatan}
                    petunjuk="Pilih gudang atau depo pemberi untuk menampilkan stok yang bisa diminta."
                  />
                </div>
                {baris.length === 0 ? (
                  <p
                    className={cn(
                      "rounded-xl border border-dashed px-4 py-10 text-center text-xs",
                      coba && galat.baris ? "border-rose-300 text-rose-700" : "border-slate-200 text-muted-foreground",
                    )}
                  >
                    {coba && galat.baris ? galat.baris : "Klik barang di katalog pemberi untuk menambahkannya."}
                  </p>
                ) : (
                  <div className="flex min-w-0 flex-col gap-2">
                    <ol className="flex min-w-0 flex-col gap-2">
                      {halIni.map(({ b, no }) => (
                        <BarisMinta
                          key={kunciBarang(b.item)}
                          idQty={`${id}-q-${kunciBarang(b.item)}`}
                          no={no}
                          b={b}
                          coba={coba}
                          peminta={ke ? { nama: ke.nama, row: petaPeminta.get(kunciBarang(b.item)), siap: stokPeminta.rows !== null } : null}
                          onUbah={(v) => ubah(kunciBarang(b.item), v)}
                          onHapus={() => hapus(kunciBarang(b.item))}
                        />
                      ))}
                    </ol>
                    {jmlHal > 1 && (
                      <nav aria-label="Halaman barang diminta" className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
                        <p aria-live="polite" className="min-w-0 flex-1 basis-40 text-[11px] text-muted-foreground tabular-nums">
                          {angka(awal + 1)}–{angka(awal + halIni.length)} dari {angka(urut.length)} barang · terbaru di atas
                        </p>
                        {salahLain.length > 0 && (
                          <Button type="button" variant="ghost" size="xs" onClick={() => keBaris(kunciBarang(salahLain[0].b.item))} className="text-rose-700 hover:bg-rose-50 hover:text-rose-800">
                            Periksa {angka(salahLain.length)} baris lain
                          </Button>
                        )}
                        <span className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="secondary"
                            size="icon-xs"
                            onClick={() => halAman > 0 && setHal(halAman - 1)}
                            aria-disabled={halAman === 0}
                            aria-label="Halaman sebelumnya"
                            className="bg-white shadow-xs aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
                          >
                            <ChevronLeft aria-hidden="true" />
                          </Button>
                          <span className="min-w-10 text-center text-[11px] font-medium tabular-nums">
                            <span className="sr-only">Halaman </span>
                            {halAman + 1} / {jmlHal}
                          </span>
                          <Button
                            type="button"
                            variant="secondary"
                            size="icon-xs"
                            onClick={() => halAman < jmlHal - 1 && setHal(halAman + 1)}
                            aria-disabled={halAman === jmlHal - 1}
                            aria-label="Halaman berikutnya"
                            className="bg-white shadow-xs aria-disabled:cursor-not-allowed aria-disabled:opacity-40"
                          >
                            <ChevronRight aria-hidden="true" />
                          </Button>
                        </span>
                      </nav>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </Card>

        <BilahAksi>
          <p className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground tabular-nums">
            {ke?.nama ?? "Unit peminta belum dipilih"} ← {dari?.nama ?? "pemberi belum dipilih"} · {angka(baris.length)} barang · {angka(unit)} unit
          </p>
          <Button type="submit" size="xs" aria-disabled={sibuk} className="aria-disabled:cursor-wait aria-disabled:opacity-60">
            {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <Send aria-hidden="true" />}
            {sibuk ? "Mengajukan…" : "Ajukan permintaan"}
          </Button>
        </BilahAksi>
      </form>

      <KonfirmasiDialog
        open={gantiDari !== null}
        onBatal={() => setGantiDari(null)}
        nada="amber"
        ikon={Repeat}
        judul="Ganti pemberi?"
        utama={{
          label: "Ganti & kosongkan barang",
          ikon: Repeat,
          onClick: () => {
            if (gantiDari) setDariId(gantiDari);
            setBaris([]);
            setGantiDari(null);
          },
        }}
        labelBatal="Tetap di pemberi ini"
      >
        <p className="text-xs/relaxed text-muted-foreground">
          Katalog mengikuti stok pemberi, jadi {angka(baris.length)} barang yang sudah dipilih akan dikosongkan.
        </p>
      </KonfirmasiDialog>
    </div>
  );
}

function BarisMinta({
  idQty,
  no,
  b,
  coba,
  peminta,
  onUbah,
  onHapus,
}: {
  idQty: string;
  no: number;
  b: Baris;
  coba: boolean;
  /** null = unit peminta belum dipilih; row undefined = barang belum terdaftar di peminta. */
  peminta: { nama: string; row: InvStockRowDTO | undefined; siap: boolean } | null;
  onUbah: (v: string) => void;
  onHapus: () => void;
}) {
  const maks = tersedia(b.item);
  const gq = galatQty(b);
  // Melebihi stok langsung terlihat (bukan menunggu ajukan) karena batasnya jelas.
  const tampilGalat = gq && (coba || Number(b.qty) > maks) ? gq : null;
  const p = peminta?.row;
  const saran = peminta ? saranMinta(p, maks) : null;

  return (
    <li className="rounded-xl bg-slate-50 p-3">
      <fieldset className="flex min-w-0 flex-col gap-2">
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
              {b.item.kode} · tersedia di pemberi {angka(maks)} {b.item.satuan}
            </p>
            {peminta && peminta.siap && (
              <p className={cn("text-[11px] tabular-nums", p && perluPesan(p) ? "text-amber-800" : "text-muted-foreground")}>
                {p
                  ? `${peminta.nama}: stok ${angka(p.qty)} ${p.satuan}${p.reorderPoint > 0 ? ` · titik pesan ulang ${angka(p.reorderPoint)}` : ""}${p.max > 0 ? ` · maks ${angka(p.max)}` : " · maks belum diatur"}`
                  : `Belum terdaftar di ${peminta.nama} — tercatat otomatis saat diproses.`}
              </p>
            )}
          </div>
          <Button type="button" variant="ghost" size="icon-xs" onClick={onHapus} aria-label={`Hapus baris ${no}: ${b.item.nama}`} className="text-muted-foreground hover:text-rose-700">
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex w-56 max-w-full flex-col gap-1">
            <label htmlFor={idQty} className="text-[11px] font-medium text-muted-foreground">
              Jumlah diminta ({b.item.satuan}) <span aria-hidden="true">*</span>
            </label>
            <InputAngka
              id={idQty}
              label={`jumlah ${b.item.nama}`}
              value={b.qty}
              onChange={onUbah}
              min={1}
              required
              enterKeyHint="next"
              aria-invalid={tampilGalat ? true : undefined}
              aria-describedby={tampilGalat ? `${idQty}-galat` : undefined}
            />
          </div>
          {saran !== null && saran > 0 && String(saran) !== b.qty && (
            <Button type="button" variant="ghost" size="xs" onClick={() => onUbah(String(saran))} className="text-emerald-800">
              <ArrowUpToLine aria-hidden="true" />
              Isi sampai maks ({angka(saran)})
            </Button>
          )}
        </div>
        {tampilGalat && (
          <p id={`${idQty}-galat`} className="text-[11px] text-rose-700">
            {tampilGalat}
          </p>
        )}
      </fieldset>
    </li>
  );
}
