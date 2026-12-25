"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, Save, UserRound } from "lucide-react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { Langkah } from "@/components/shared/langkah/Langkah";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { saveLabResult } from "@/lib/api/lab/labResult";
import { kirimPasti, perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import { toast } from "@/lib/ui/toastStore";
import { hasilKey, type CriticalNotif, type HasilItem, type LabOrder } from "../../labShared";
import { useHasilSebelumnya } from "../tren/useTrenLab";
import { KonfirmasiKritisDialog } from "./KonfirmasiKritisDialog";
import { LencanaHasil } from "./LencanaHasil";
import { TabelHasil } from "./TabelHasil";
import { DRAF_HASIL, HASIL_KOSONG, nilaiKritis, pasangNilai, susunNilai, ubahNilai } from "./isianHasil";
import { ringkasHasil, terisi } from "./prosesShared";
import { useBarisHasil } from "./useBarisHasil";

type Tanya = "kosong" | "kritis";

const BELUM_ADA: readonly HasilItem[] = [];

export function FormHasil({ order, analis, bolehSimpan, onDisimpan }: {
  order: LabOrder;
  analis: string;
  bolehSimpan: boolean;
  onDisimpan: () => Promise<void>;
}) {
  const { sebelumnya, galat: galatSebelumnya, muat: muatSebelumnya } = useHasilSebelumnya(order.id);
  const { data: baris, galat: galatBaris, muat: muatBaris } = useBarisHasil(order);
  const { isian, lanjutan, atur, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(DRAF_HASIL, order.id, HASIL_KOSONG);
  const [salah, setSalah] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [tanya, setTanya] = useState<Tanya | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const wadah = useRef<HTMLFormElement>(null);

  const hasil = useMemo(() => pasangNilai(baris ?? BELUM_ADA, isian), [baris, isian]);
  const ringkas = useMemo(() => ringkasHasil(hasil), [hasil]);
  const kritis = useMemo(() => nilaiKritis(hasil), [hasil]);

  function ubahHasil(kunci: string, nilai: string) {
    atur((kini) => ubahNilai(kini, kunci, nilai));
    if (kunci === salah) setSalah(null);
    setGalat(null);
  }

  function tandaiSalah(h: HasilItem | undefined) {
    if (!h) return;
    const kunci = hasilKey(h);
    setSalah(kunci);
    requestAnimationFrame(() =>
      wadah.current?.querySelector<HTMLInputElement>(`input[data-hasil-key="${CSS.escape(kunci)}"]`)?.focus(),
    );
  }

  function lanjutSimpan() {
    if (kritis.length > 0) setTanya("kritis");
    else void kirim([]);
  }

  function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk || !baris) return;
    if (ringkas.terisi === 0) {
      tandaiSalah(hasil[0]);
      setGalat("Isi minimal satu hasil sebelum menyimpan.");
    } else if (ringkas.kosong > 0) {
      setTanya("kosong");
    } else {
      lanjutSimpan();
    }
  }

  async function kirim(criticalNotifs: CriticalNotif[]) {
    setSibuk(true);
    setGalat(null);
    try {
      const catatan = isian.catatan.trim() || undefined;
      const values = susunNilai(hasil);
      await kirimPasti(
        DRAF_HASIL.kunci(order.id),
        { analis, catatan, criticalNotifs, values },
        (isi, idPermintaan) => saveLabResult(order.id, isi, idPermintaan),
        { catatan, values, laporan: criticalNotifs.map((n) => [n.testNama, n.metode, n.konfirmasiOleh]) },
      );
      tandaiTersimpan(isian);
      toast.success("Hasil tersimpan", "Menunggu validasi dokter penanggung jawab Lab");
      await onDisimpan();
    } catch (e) {
      const pesan = pesanKirim(e);
      setGalat(pesan);
      toast.error("Hasil belum tersimpan", pesan);
      if (perluMuatUlang(e)) await onDisimpan();
    } finally {
      setTanya(null);
      setSibuk(false);
    }
  }

  return (
    <Langkah
      no={2}
      judul="Entry hasil"
      status="aktif"
      terakhir
      ket="Ketik hasil per parameter. Enter pindah ke isian berikutnya, status dihitung dari nilai rujukan."
      aksi={<LencanaHasil ringkas={ringkas} />}
    >
      <form ref={wadah} onSubmit={simpan} noValidate aria-labelledby="langkah-2" className="flex flex-col gap-3 p-3.5">
        {lanjutan && (
          <LanjutanDraf
            pada={lanjutan.pada}
            judulBuang="Mulai dari awal?"
            isian={["Hasil pemeriksaan"]}
            onUlang={() => mulaiDari(HASIL_KOSONG)}
          />
        )}

        {galatBaris && (
          <GalatSederhana
            judul={baris ? "Nilai rujukan gagal diperbarui" : "Daftar parameter gagal dimuat"}
            pesan={galatBaris}
            onUlang={() => void muatBaris()}
          />
        )}
        {galatSebelumnya && (
          <GalatSederhana
            judul="Hasil sebelumnya belum bisa dibandingkan"
            pesan={galatSebelumnya}
            onUlang={() => void muatSebelumnya()}
          />
        )}
        {!baris && !galatBaris && (
          <div aria-busy="true" aria-label="Memuat parameter pemeriksaan" className="flex flex-col gap-2">
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}
          </div>
        )}
        {baris && <TabelHasil hasil={hasil} editable sebelumnya={sebelumnya} invalidKey={salah} onUbah={ubahHasil} />}

        <div className="flex flex-col gap-1">
          <label htmlFor={`catatan-${order.id}`} className="text-[11px] font-medium text-slate-700">
            Catatan analis <span className="font-normal text-muted-foreground">(opsional)</span>
          </label>
          <Textarea
            id={`catatan-${order.id}`}
            value={isian.catatan}
            onChange={(e) => ubah({ catatan: e.target.value })}
            maxLength={1000}
            placeholder="Mis. sampel sedikit hemolisis, hasil kalium dapat meningkat palsu"
            className="min-h-12 text-xs md:text-xs"
          />
        </div>

        {!bolehSimpan && (
          <Alert className="border-amber-200 bg-amber-50 py-2.5 text-amber-900 [&>svg]:text-amber-600">
            <AlertTriangle aria-hidden="true" />
            <AlertTitle className="text-xs font-semibold">Anda belum ditugaskan ke Laboratorium</AlertTitle>
            <AlertDescription className="text-[11px] text-amber-800">
              Hanya analis yang ditugaskan (SDM Assignment) yang dapat menyimpan hasil. Hubungi admin.
            </AlertDescription>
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
          <Button type="submit" size="xs" disabled={sibuk || !bolehSimpan || !baris}>
            {sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}
            Simpan &amp; kirim ke validasi
          </Button>
        </div>
      </form>

      <Dialog open={tanya === "kosong"} onOpenChange={(buka) => setTanya(buka ? "kosong" : null)}>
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
              disabled={sibuk}
              onClick={() => {
                setTanya(null);
                tandaiSalah(hasil.find((h) => !terisi(h)));
              }}
            >
              Isi dulu
            </Button>
            <Button size="xs" disabled={sibuk} onClick={lanjutSimpan}>
              {sibuk && <Spinner className="size-3" />}
              Tetap simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <KonfirmasiKritisDialog
        open={tanya === "kritis"}
        onOpenChange={(buka) => setTanya(buka ? "kritis" : null)}
        items={kritis}
        pelapor={analis}
        tujuan={`${order.unitAsal}${order.dokter ? ` (${order.dokter})` : ""}`}
        sibuk={sibuk}
        onKonfirmasi={(dilaporkan) => void kirim(dilaporkan)}
      />
    </Langkah>
  );
}
