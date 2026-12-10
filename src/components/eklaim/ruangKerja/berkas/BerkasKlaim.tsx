"use client";

// Tab "Berkas klaim" ruang kerja klaim (C-A26 · C-S09) — berkas pendukung internal RS (belum dikirim ke E-Klaim).
// • Kepala: kelengkapan dokumen WAJIB (meter + daftar yang kurang), sorotan amber untuk berkas yang tertinggal dari RME,
//   tombol "Tarik semua" (yang tersedia & belum ditarik / berubah).
// • Dokumen dari RME: SEP, resume medis, lab, radiologi, CPPT, triase, tagihan & kuitansi, PDF klaim E-Klaim.
// • Berkas tersimpan (keterangan bisa diubah, lihat/unduh/hapus) + formulir unggah di kolom samping (container query).
// • Data dimuat saat tab pertama dibuka; jumlah dokumen wajib yang kurang dilaporkan ke orkestrator (lencana tab).
// • Hasil aksi diumumkan lewat `role="status"` orkestrator + toast; pesan galat berbahasa pengguna (pesanBerkas).
// Komponen shadcn: Card · Button · Skeleton · Spinner + SumberRme · DaftarBerkas · UnggahBerkas · PratinjauBerkas.

import { useCallback, useEffect, useId, useState } from "react";
import { AlertTriangle, CheckCircle2, DownloadCloud, FolderOpen, Info, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { hapusBerkas, isiBerkas, listBerkas, tarikBerkas, tarikSemuaBerkas, ubahBerkas, unggahBerkas } from "@/lib/api/eklaim/berkas";
import type { BerkasDTO, BerkasKlaimDTO, JenisTarik } from "@/lib/schemas/eklaim/berkas";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { GalatSederhana, KARTU, Meter } from "../../shared/klaimUi";
import { JENIS_INFO, pesanBerkas } from "./berkasLabel";
import DaftarBerkas from "./DaftarBerkas";
import PratinjauBerkas, { unduhUrl } from "./PratinjauBerkas";
import SumberRme, { keadaanSumber } from "./SumberRme";
import UnggahBerkas, { type IsianUnggah } from "./UnggahBerkas";

/** Ringkasan kelengkapan untuk kepala & lencana tab. */
export function kelengkapan(d: BerkasKlaimDTO) {
  const wajib = d.sumber.filter((s) => s.wajib);
  const lengkap = wajib.filter((s) => keadaanSumber(s) === "ditarik");
  const kurang = wajib.filter((s) => keadaanSumber(s) !== "ditarik");
  const bisaTarik = d.sumber.filter((s) => s.status === "tersedia" && (keadaanSumber(s) === "belum" || keadaanSumber(s) === "berubah"));
  const berubah = d.sumber.filter((s) => keadaanSumber(s) === "berubah");
  return { wajib, lengkap, kurang, bisaTarik, berubah };
}

const daftarLabel = (jenis: readonly JenisTarik[]) => jenis.map((j) => JENIS_INFO[j].label.toLowerCase()).join(", ");

export default function BerkasKlaim({
  klaimId,
  terkirim,
  izinTarik,
  izinUbah,
  izinHapus,
  onKurang,
  umumkan,
}: {
  klaimId: string;
  terkirim: boolean;
  izinTarik: boolean;
  izinUbah: boolean;
  izinHapus: boolean;
  /** Jumlah dokumen wajib yang belum lengkap (null = belum dimuat). */
  onKurang: (n: number | null) => void;
  umumkan: (teks: string) => void;
}) {
  const id = useId();
  const [data, setData] = useState<BerkasKlaimDTO | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [putaran, setPutaran] = useState(0);
  const [proses, setProses] = useState<JenisTarik | "semua" | null>(null);
  const [lihat, setLihat] = useState<BerkasDTO | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    listBerkas(klaimId, ac.signal).then(
      (d) => {
        setData(d);
        setGalat(null);
      },
      (e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setGalat(pesanBerkas(e, "Memuat berkas"));
      },
    );
    return () => ac.abort();
  }, [klaimId, putaran]);

  useEffect(() => {
    onKurang(data ? kelengkapan(data).kurang.length : null);
  }, [data, onKurang]);

  const ulang = useCallback(() => setPutaran((n) => n + 1), []);

  const tarik = async (jenis: JenisTarik) => {
    if (proses) return;
    setProses(jenis);
    const label = JENIS_INFO[jenis].label;
    try {
      const sudah = data?.sumber.find((s) => s.jenis === jenis)?.berkasId;
      setData(await tarikBerkas(klaimId, jenis));
      const pesan = `${label} ${sudah ? "diperbarui dari data terbaru" : "berhasil ditarik"}.`;
      toast.success(sudah ? "Berkas diperbarui" : "Berkas ditarik", pesan);
      umumkan(pesan);
    } catch (e) {
      const pesan = pesanBerkas(e, `Menarik ${label.toLowerCase()}`);
      toast.error(`${label} belum bisa ditarik`, pesan);
      umumkan(pesan);
    } finally {
      setProses(null);
    }
  };

  const tarikSemua = async () => {
    if (proses) return;
    setProses("semua");
    try {
      const h = await tarikSemuaBerkas(klaimId);
      setData(h.berkas);
      const ok = h.ditarik.length ? `${h.ditarik.length} dokumen ditarik: ${daftarLabel(h.ditarik)}.` : "Tidak ada dokumen baru yang ditarik.";
      const lewat = h.dilewati.length ? ` ${h.dilewati.length} dilewati — ${h.dilewati.map((d) => `${JENIS_INFO[d.jenis].label}: ${d.alasan}`).join("; ")}.` : "";
      if (h.dilewati.length) toast.warning("Sebagian dokumen belum bisa ditarik", `${ok}${lewat}`);
      else toast.success("Dokumen RME ditarik", ok);
      umumkan(`${ok}${lewat}`);
    } catch (e) {
      const pesan = pesanBerkas(e, "Menarik dokumen");
      toast.error("Dokumen belum bisa ditarik", pesan);
      umumkan(pesan);
    } finally {
      setProses(null);
    }
  };

  const unggah = async (isi: IsianUnggah): Promise<string | null> => {
    try {
      setData(await unggahBerkas(klaimId, isi));
      const pesan = `${isi.berkas.name} diunggah sebagai ${JENIS_INFO[isi.jenis].label.toLowerCase()}.`;
      toast.success("Berkas diunggah", pesan);
      umumkan(pesan);
      return null;
    } catch (e) {
      return pesanBerkas(e, "Mengunggah berkas");
    }
  };

  const simpanKeterangan = async (b: BerkasDTO, keterangan: string | null): Promise<string | null> => {
    try {
      const baru = await ubahBerkas(klaimId, b.id, { keterangan });
      setData((d) => (d ? { ...d, berkas: d.berkas.map((x) => (x.id === b.id ? { ...baru, berubahDiRme: x.berubahDiRme } : x)) } : d));
      umumkan(`Keterangan ${JENIS_INFO[b.jenis].label.toLowerCase()} ${keterangan ? "disimpan" : "dikosongkan"}.`);
      return null;
    } catch (e) {
      return pesanBerkas(e, "Menyimpan keterangan");
    }
  };

  const unduh = async (b: BerkasDTO) => {
    try {
      const h = await isiBerkas(klaimId, b.id);
      const url = URL.createObjectURL(h.blob);
      unduhUrl(url, b.namaFile);
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      umumkan(`${b.namaFile} diunduh.`);
    } catch (e) {
      toast.error("Berkas belum bisa diunduh", pesanBerkas(e, "Mengunduh berkas"));
    }
  };

  const hapus = async (b: BerkasDTO): Promise<string | null> => {
    try {
      await hapusBerkas(klaimId, b.id);
      setData((d) =>
        d
          ? {
              berkas: d.berkas.filter((x) => x.id !== b.id),
              sumber: d.sumber.map((s) => (s.berkasId === b.id ? { ...s, berkasId: null, berubah: false } : s)),
            }
          : d,
      );
      const pesan = `${JENIS_INFO[b.jenis].label} dihapus dari klaim.`;
      toast.success("Berkas dihapus", pesan);
      umumkan(pesan);
      return null;
    } catch (e) {
      return pesanBerkas(e, "Menghapus berkas");
    }
  };

  if (!data) {
    return galat ? (
      <GalatSederhana judul="Berkas klaim belum bisa dimuat" pesan={galat} onUlang={ulang} />
    ) : (
      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  const k = kelengkapan(data);
  const semuaLengkap = k.kurang.length === 0;
  const klaimBelumFinal = data.sumber.find((s) => s.jenis === "klaim_eklaim")?.status === "belum_siap";

  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      {galat && <GalatSederhana judul="Gagal memperbarui — menampilkan data terakhir" pesan={galat} onUlang={ulang} />}

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 px-4 py-3.5">
          <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
              <FolderOpen className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 basis-56">
              <h2 id={`${id}-judul`} className="text-sm font-semibold">
                Berkas klaim
              </h2>
              <p className="text-[11px] text-muted-foreground">Berkas pendukung internal RS — disusun dari rekam medis atau diunggah. Belum dikirim ke E-Klaim.</p>
            </div>
            {izinTarik && k.bisaTarik.length > 0 && (
              <Button type="button" size="xs" onClick={() => void tarikSemua()} aria-disabled={proses !== null || undefined} className="aria-disabled:opacity-70">
                {proses === "semua" ? <Spinner className="size-3" aria-hidden="true" /> : <DownloadCloud aria-hidden="true" />}
                Tarik semua <span className="tabular-nums opacity-80">({k.bisaTarik.length})</span>
              </Button>
            )}
          </header>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-[11px]">
              <span className="font-medium">
                Dokumen wajib{" "}
                <span className={cn("tabular-nums", semuaLengkap ? "text-emerald-700" : "text-foreground")}>
                  {k.lengkap.length}/{k.wajib.length}
                </span>
              </span>
              <span className={cn("inline-flex items-center gap-1", semuaLengkap ? "text-emerald-700" : "text-muted-foreground")}>
                {semuaLengkap ? (
                  <>
                    <CheckCircle2 aria-hidden="true" className="size-3" />
                    Lengkap
                  </>
                ) : (
                  `Kurang: ${daftarLabel(k.kurang.map((s) => s.jenis))}`
                )}
              </span>
            </div>
            <Meter value={k.lengkap.length} max={Math.max(1, k.wajib.length)} tone={semuaLengkap ? "emerald" : "amber"} label="Kelengkapan dokumen wajib" />
          </div>

          {k.berubah.length > 0 && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
              <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-600" />
              <span>
                <span className="font-semibold">{k.berubah.length} berkas tertinggal dari rekam medis</span> ({daftarLabel(k.berubah.map((s) => s.jenis))}). Tarik
                ulang supaya isi berkas sama dengan data klaim.
              </span>
            </p>
          )}
          {klaimBelumFinal && (
            <p className="flex items-start gap-2 rounded-lg bg-sky-50 px-3 py-2 text-[11px] text-sky-950">
              <Info aria-hidden="true" className="mt-px size-3.5 shrink-0 text-sky-600" />
              PDF klaim E-Klaim baru bisa ditarik sesudah final klaim di tab Koding INA-CBG.
            </p>
          )}
          {!izinTarik && <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-muted-foreground">Tanpa izin mengelola berkas — berkas hanya bisa dilihat dan diunduh.</p>}
        </section>
      </Card>

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-rme`} className="flex flex-col gap-3 px-4 py-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id={`${id}-rme`} className="text-xs font-semibold">
              Dokumen dari rekam medis
            </h3>
            <p className="text-[11px] text-muted-foreground">Disusun server dari data EHIS terkini · tarik ulang mengganti isi, keterangan tetap</p>
          </div>
          <SumberRme sumber={data.sumber} berkas={data.berkas} izinTarik={izinTarik} proses={proses} onTarik={(j) => void tarik(j)} onLihat={setLihat} />
        </section>
      </Card>

      <div className={cn("grid items-start gap-4", izinTarik && "@3xl:grid-cols-[minmax(0,1fr)_19rem]")}>
        <DaftarBerkas
          berkas={data.berkas}
          izinUbah={izinUbah}
          izinHapus={izinHapus}
          terkunci={terkirim}
          aksi={{ lihat: setLihat, unduh, simpanKeterangan }}
          onHapus={hapus}
        />
        {izinTarik && (
          <Card className={cn(KARTU, "@3xl:sticky @3xl:top-4")}>
            <section aria-labelledby={`${id}-unggah`} className="flex flex-col gap-3 px-4 py-3.5">
              <h3 id={`${id}-unggah`} className="flex items-center gap-1.5 text-xs font-semibold">
                <Upload aria-hidden="true" className="size-3.5 text-teal-700" />
                Unggah berkas
              </h3>
              <UnggahBerkas onUnggah={unggah} />
            </section>
          </Card>
        )}
      </div>

      <PratinjauBerkas klaimId={klaimId} berkas={lihat} onTutup={() => setLihat(null)} />
    </div>
  );
}
