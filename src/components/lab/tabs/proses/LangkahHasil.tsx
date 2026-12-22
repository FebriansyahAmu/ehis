"use client";

// Langkah 2 — Entry hasil. Baris = parameter katalog (master.LabTest, rujukan sesuai jenis kelamin &
// usia) atau hasil tersimpan. Flag dihitung saat mengetik; kolom "Sebelumnya" + delta check dari hasil
// tervalidasi terakhir pasien. Simpan: tidak ada isian → galat + fokus; sebagian kosong → konfirmasi;
// ada nilai kritis yang belum dilaporkan → dialog pelaporan; lalu POST hasil (server: Diterima →
// Menunggu validasi). Sesudah disimpan → tabel hanya-baca + tombol menuju tab Validasi.

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, Save, Siren, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { getLabTestParams } from "@/lib/api/lab/labCatalog";
import { getLabResult, saveLabResult, type LabResultDTO } from "@/lib/api/lab/labResult";
import {
  buildHasilFromCatalog, dtoValueToHasil, updateLabWorkflow,
  type CriticalNotif, type HasilItem, type LabOrder,
} from "../../labShared";
import { KonfirmasiKritisDialog } from "./KonfirmasiKritisDialog";
import { Langkah } from "@/components/shared/langkah/Langkah";
import { TabelHasil } from "./TabelHasil";
import { useHasilSebelumnya } from "./useHasilSebelumnya";
import { ambangKritis, flagDari, hasilKey, normalAngka, ringkasHasil, terisi } from "./prosesShared";

const TERKUNCI = ["Divalidasi", "Selesai"];

export function LangkahHasil({
  order, analis, bolehSimpan, onDisimpan, onBukaValidasi,
}: {
  order: LabOrder;
  analis: string;
  bolehSimpan: boolean;
  onDisimpan: () => void;
  onBukaValidasi: () => void;
}) {
  if (order.status === "Menunggu" || order.status === "Ditolak") {
    return (
      <Langkah
        no={2}
        judul="Entry hasil"
        status="terkunci"
        terakhir
        ket={order.status === "Ditolak" ? "Sampel ditolak — tidak ada hasil untuk diisi" : "Terima order lebih dulu untuk mulai mengisi hasil"}
      />
    );
  }
  return <IsiHasil order={order} analis={analis} bolehSimpan={bolehSimpan} onDisimpan={onDisimpan} onBukaValidasi={onBukaValidasi} />;
}

function IsiHasil({ order, analis, bolehSimpan, onDisimpan, onBukaValidasi }: {
  order: LabOrder; analis: string; bolehSimpan: boolean; onDisimpan: () => void; onBukaValidasi: () => void;
}) {
  const terkunci = TERKUNCI.includes(order.status);
  const [hasil, setHasil] = useState<HasilItem[]>(() => order.hasil ?? order.items.map((i) => ({
    rowKey: i.id, kode: i.kode, nama: i.nama, kategori: i.kategori, satuan: "", rujukanStr: "—",
  })));
  const [tersimpan, setTersimpan] = useState<LabResultDTO | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [catatan, setCatatan] = useState("");
  const [invalidKey, setInvalidKey] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tanyaKosong, setTanyaKosong] = useState(false);
  const [kritisBuka, setKritisBuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const wadah = useRef<HTMLFormElement>(null);
  const sebelumnya = useHasilSebelumnya(order);

  // Hasil tersimpan (DB) diutamakan; belum ada → baris dari parameter katalog. Nilai yang sudah
  // diketik tidak ditimpa.
  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        const res = await getLabResult(order.id, ac.signal);
        if (ac.signal.aborted) return;
        if (res) {
          setTersimpan(res);
          setHasil(res.values.map(dtoValueToHasil));
          setCatatan(res.catatan ?? "");
          return;
        }
        if (order.hasil) return;
        const ids = [...new Set(order.items.map((i) => i.labTestId).filter((x): x is string => !!x))];
        if (ids.length === 0) return;
        const tests = await getLabTestParams(ids, ac.signal);
        if (ac.signal.aborted) return;
        const rows = buildHasilFromCatalog(order, tests);
        setHasil((prev) => (prev.some(terisi) ? prev : rows));
      } catch { /* diam — baris cadangan dari daftar pemeriksaan tetap dipakai */ }
      finally { if (!ac.signal.aborted) setMemuat(false); }
    })();
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id]);

  const ringkas = useMemo(() => ringkasHasil(hasil), [hasil]);
  const sudahDilaporkan = useMemo(
    () => ((tersimpan?.criticalNotifs as CriticalNotif[] | undefined) ?? order.criticalNotifs ?? []).filter((n) => n.confirmed),
    [tersimpan, order.criticalNotifs],
  );
  const kritisBaru = useMemo<CriticalNotif[]>(
    () => hasil
      .filter((h) => terisi(h) && flagDari(h) === "C" && !sudahDilaporkan.some((a) => a.testNama === h.nama))
      .map((h) => ({ testNama: h.nama, nilai: `${h.nilai!.trim()} ${h.satuan}`.trim(), threshold: ambangKritis(h), confirmed: false })),
    [hasil, sudahDilaporkan],
  );

  function ubah(key: string, nilai: string) {
    setHasil((prev) => prev.map((h) => (hasilKey(h) === key ? { ...h, nilai } : h)));
    if (key === invalidKey) setInvalidKey(null);
    if (galat) setGalat(null);
  }

  function fokus(key?: string) {
    const sel = key ? `input[data-hasil-key="${CSS.escape(key)}"]` : "input[data-hasil-key]";
    wadah.current?.querySelector<HTMLInputElement>(sel)?.focus();
  }

  function simpan(e?: FormEvent, lewatiKosong = false) {
    e?.preventDefault();
    if (sibuk) return;
    if (ringkas.terisi === 0) {
      const pertama = hasil[0] ? hasilKey(hasil[0]) : null;
      setInvalidKey(pertama);
      setGalat("Isi minimal satu hasil sebelum menyimpan.");
      fokus(pertama ?? undefined);
      return;
    }
    if (ringkas.kosong > 0 && !lewatiKosong) { setTanyaKosong(true); return; }
    if (kritisBaru.length > 0) { setKritisBuka(true); return; }
    void kirim(sudahDilaporkan);
  }

  async function kirim(criticalNotifs: CriticalNotif[]) {
    const akhir = hasil.map((h) => ({ ...h, nilai: normalAngka(h.nilai) || undefined, flag: flagDari(h) }));
    setSibuk(true);
    setGalat(null);
    try {
      await saveLabResult(order.id, {
        analis,
        catatan: catatan.trim() || undefined,
        criticalNotifs,
        values: akhir.map((h) => ({
          rowKey: hasilKey(h), labTestId: h.labTestId, labParameterId: h.labParameterId,
          kodeTes: h.kode, nama: h.nama, kategori: h.kategori, nilai: h.nilai, satuan: h.satuan,
          rujukanStr: h.rujukanStr, nilaiMin: h.nilaiMin, nilaiMax: h.nilaiMax,
          criticalLow: h.criticalLow, criticalHigh: h.criticalHigh, flag: h.flag,
        })),
      });
      // Overlay sesi agar tab Validasi langsung melihat hasil; status final tetap dari server.
      updateLabWorkflow(order.id, {
        status: "Divalidasi", hasil: akhir, analis, criticalNotifs,
        timestamps: { analisa: new Date().toISOString() },
      });
      setKritisBuka(false);
      toast.success("Hasil tersimpan", "Menunggu validasi dokter penanggung jawab Lab");
      onDisimpan();
    } catch (err) {
      const pesan = err instanceof ApiError ? err.message : "Gagal menyimpan hasil — periksa koneksi lalu coba lagi";
      setGalat(pesan);
      setKritisBuka(false);
      toast.error("Gagal menyimpan hasil", pesan);
    } finally {
      setSibuk(false);
    }
  }

  const lencana = (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 tabular-nums">
        <span aria-hidden="true" className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
          <span className="block h-full rounded-full bg-sky-500 transition-[width] motion-reduce:transition-none" style={{ width: `${ringkas.total ? (ringkas.terisi / ringkas.total) * 100 : 0}%` }} />
        </span>
        {ringkas.terisi}/{ringkas.total} terisi
      </span>
      {ringkas.abnormal > 0 && (
        <span className="rounded-full bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-900 ring-1 ring-amber-200 ring-inset">{ringkas.abnormal} abnormal</span>
      )}
      {ringkas.kritis > 0 && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white">
          <Siren aria-hidden="true" className="size-3" />{ringkas.kritis} kritis
        </span>
      )}
    </div>
  );

  return (
    <Langkah
      no={2}
      judul="Entry hasil"
      status={terkunci ? "selesai" : "aktif"}
      terakhir
      ket={terkunci
        ? <>Disimpan <span className="font-medium text-slate-700">{tersimpan?.analis || order.analis || "analis"}</span>{order.status === "Divalidasi" ? " · menunggu validasi" : " · sudah divalidasi"}</>
        : "Ketik hasil per parameter — Enter pindah ke isian berikutnya. Status dihitung otomatis dari nilai rujukan."}
      aksi={lencana}
    >
      <form ref={wadah} onSubmit={simpan} noValidate aria-labelledby="langkah-2" className="flex flex-col gap-3 p-3.5">
        {sudahDilaporkan.length > 0 && (
          <div className="rounded-lg bg-rose-50/70 px-3 py-2 ring-1 ring-rose-200 ring-inset">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-900">
              <Siren aria-hidden="true" className="size-3.5" />{sudahDilaporkan.length} nilai kritis sudah dilaporkan
            </p>
            <ul className="mt-1 space-y-0.5 text-[11px] text-rose-800">
              {sudahDilaporkan.map((n, i) => (
                <li key={`${n.testNama}-${i}`} className="tabular-nums">
                  {n.testNama} {n.nilai} — {n.metode?.toLowerCase()} ke {n.konfirmasiOleh}{n.waktu ? `, ${n.waktu}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}

        {memuat ? (
          <div aria-busy="true" aria-label="Memuat parameter pemeriksaan" className="flex flex-col gap-2">
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}
          </div>
        ) : (
          <TabelHasil hasil={hasil} editable={!terkunci} sebelumnya={sebelumnya} invalidKey={invalidKey} onUbah={ubah} />
        )}

        {terkunci ? (
          <>
            {tersimpan?.catatan && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-700"><span className="font-medium text-slate-900">Catatan analis: </span>{tersimpan.catatan}</p>
            )}
            {order.status === "Divalidasi" && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50/70 px-3 py-2 ring-1 ring-emerald-200 ring-inset">
                <p className="min-w-0 flex-1 basis-48 text-[11px] text-emerald-900">Hasil menunggu validasi dokter penanggung jawab Laboratorium.</p>
                <Button type="button" size="xs" variant="outline" onClick={onBukaValidasi}>Buka validasi<ArrowRight aria-hidden="true" /></Button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor={`catatan-${order.id}`} className="text-[11px] font-medium text-slate-700">
                Catatan analis <span className="font-normal text-muted-foreground">(opsional)</span>
              </label>
              <Textarea
                id={`catatan-${order.id}`}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                maxLength={1000}
                placeholder="Mis. sampel sedikit hemolisis, hasil kalium dapat meningkat palsu"
                className="min-h-12 text-xs md:text-xs"
              />
            </div>

            {!bolehSimpan && (
              <Alert className="border-amber-200 bg-amber-50 py-2.5 text-amber-900 [&>svg]:text-amber-600">
                <AlertTriangle aria-hidden="true" />
                <AlertTitle className="text-xs font-semibold">Anda belum ditugaskan ke Laboratorium</AlertTitle>
                <AlertDescription className="text-[11px] text-amber-800">Hanya analis yang ditugaskan (SDM Assignment) yang dapat menyimpan hasil. Hubungi admin.</AlertDescription>
              </Alert>
            )}
            {galat && (
              <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 ring-1 ring-rose-200 ring-inset">
                <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />{galat}
              </p>
            )}

            <div className="sticky bottom-0 z-10 -mx-3.5 -mb-3.5 flex flex-wrap items-center gap-2 rounded-b-xl border-t border-slate-100 bg-white/95 px-3.5 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-white/80">
              <span className="flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-[11px] text-muted-foreground">
                <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
                Analis <span className="truncate font-medium text-slate-800">{analis || "—"}</span>
                <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-500">akun login</span>
              </span>
              <Button type="submit" size="xs" disabled={sibuk || !bolehSimpan || memuat}>
                {sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}
                Simpan &amp; kirim ke validasi
              </Button>
            </div>
          </>
        )}
      </form>

      <Dialog open={tanyaKosong} onOpenChange={setTanyaKosong}>
        <DialogContent data-accent="sky" className="gap-3 sm:max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle className="text-sm">{ringkas.kosong} parameter belum diisi</DialogTitle>
            <DialogDescription className="text-xs">
              Parameter kosong ikut tersimpan tanpa hasil dan tidak dapat diisi lagi sesudah dikirim ke validasi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-end gap-2">
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                setTanyaKosong(false);
                const k = hasil.find((h) => !terisi(h));
                if (k) { setInvalidKey(hasilKey(k)); requestAnimationFrame(() => fokus(hasilKey(k))); }
              }}
            >
              Isi dulu
            </Button>
            <Button size="xs" onClick={() => { setTanyaKosong(false); simpan(undefined, true); }}>Tetap simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <KonfirmasiKritisDialog
        open={kritisBuka}
        onOpenChange={setKritisBuka}
        items={kritisBaru}
        pelapor={analis}
        tujuan={`${order.unitAsal}${order.dokter ? ` (${order.dokter})` : ""}`}
        sibuk={sibuk}
        onKonfirmasi={(baru) => void kirim([...sudahDilaporkan, ...baru])}
      />
    </Langkah>
  );
}

