"use client";

// ANT5 — Monitoring task Antrol: apakah tiap waktu pelayanan (task 1–7/99) sudah diterima BPJS,
// tahap mana yang paling lama, dan kirim ulang/koreksi waktu. Daftar di kiri, rincian menempel di
// kanan pada layar lebar (Sheet bila sempit). Pengiriman masih simulasi di peramban (antreanStore).

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, RotateCw, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { KepalaKartu, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring } from "@/components/bpjs/shared/vclaimUi";
import { useSkeletonDelay } from "@/components/master/shared";
import { buildSeedAntrean } from "@/lib/antrean/antreanSeed";
import { editTaskWaktu, resendBelumTerkirim, resendTask, seedAntrean, useAntreanStore } from "@/lib/antrean/antreanStore";
import { jumlahKirim, keadaanKirim, lamaTahap, ringkasMonitor, siapLapor, tungguSampaiPoli, urutkanMonitor } from "@/lib/antrean/monitorTask";
import { dokterAntrean, namaAntrean, poliAntrean } from "@/lib/antrean/tampil";
import type { TaskId } from "@/lib/antrean/types";
import { toast } from "@/lib/ui/toastStore";
import { useMediaQuery } from "@/lib/ui/useMediaQuery";
import { cn } from "@/lib/ui/utils";
import { Halaman, KepalaHalaman, KerangkaHalaman, SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { DaftarMonitor } from "./DaftarMonitor";
import { DetailMonitor, type AksiTask } from "./DetailMonitor";
import { KoreksiWaktuDialog } from "./KoreksiWaktuDialog";
import { RingkasanKirim, type SaringKirim } from "./RingkasanKirim";
import { WaktuTahap } from "./WaktuTahap";

export function MonitoringPage() {
  const id = useId();
  const store = useAntreanStore();
  const loaded = useSkeletonDelay(500);
  const lebar = useMediaQuery("(min-width: 80rem)");

  const [saring, setSaring] = useState<SaringKirim>("semua");
  const [q, setQ] = useState("");
  const [pilih, setPilih] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  /** `n` membuat dialog dirakit ulang tiap dibuka (isian selalu mulai dari waktu tersimpan). */
  const [koreksi, setKoreksi] = useState<{ kode: string; taskid: TaskId; buka: boolean; n: number } | null>(null);

  useEffect(() => {
    seedAntrean(buildSeedAntrean());
  }, []);

  const semua = useMemo(() => urutkanMonitor(Object.values(store.byKode)), [store.byKode]);
  const ringkas = useMemo(() => ringkasMonitor(semua), [semua]);
  const tahap = useMemo(() => lamaTahap(semua), [semua]);
  const tungguPoli = useMemo(() => tungguSampaiPoli(semua), [semua]);

  const kata = q.trim().toLowerCase();
  const rows = semua.filter((r) => {
    if (saring !== "semua" && keadaanKirim(r.tasks) !== saring) return false;
    return !kata || [r.nomorAntrean, r.kodebooking, namaAntrean(r), r.pasien.noRM, poliAntrean(r), dokterAntrean(r)].filter(Boolean).join(" ").toLowerCase().includes(kata);
  });
  const adaSaring = saring !== "semua" || kata !== "";
  // Antrean terpilih tetap tampil walau keluar dari saringan (mis. sesudah berhasil dikirim ulang).
  const rec = (pilih ? store.byKode[pilih] : undefined) ?? rows[0] ?? null;
  const bisaDikirim = semua.filter(siapLapor).reduce((n, r) => n + r.tasks.length - jumlahKirim(r.tasks).terkirim, 0);

  const recKoreksi = koreksi ? store.byKode[koreksi.kode] : undefined;
  const taskKoreksi = recKoreksi?.tasks.find((t) => t.taskid === koreksi?.taskid);

  const aksi: AksiTask = {
    onKirimUlang: (r, taskid) => {
      if (resendTask(r.kodebooking, taskid)) toast.success(`Task ${taskid} terkirim`, `Antrean ${r.nomorAntrean}, ${namaAntrean(r)}`);
    },
    onKirimSemua: (r) => {
      const n = resendBelumTerkirim(r.kodebooking);
      toast.success(`${n} task terkirim`, `Antrean ${r.nomorAntrean}, ${namaAntrean(r)}`);
    },
    onKoreksi: (r, task) => setKoreksi((k) => ({ kode: r.kodebooking, taskid: task.taskid, buka: true, n: (k?.n ?? 0) + 1 })),
  };

  function simpanKoreksi(waktu: number, kirim: boolean): string | null {
    if (!koreksi) return null;
    const hasil = editTaskWaktu(koreksi.kode, koreksi.taskid, waktu);
    if (!hasil.ok) return hasil.error ?? "Waktu tidak bisa disimpan";
    const terkirim = kirim && resendTask(koreksi.kode, koreksi.taskid);
    setKoreksi({ ...koreksi, buka: false });
    toast.success(`Waktu task ${koreksi.taskid} dikoreksi`, terkirim ? "Waktu baru sudah dikirim." : kirim ? "Dikirim sesudah poli dan dokter dipilih di loket." : "Belum dikirim: BPJS masih mencatat waktu lama.");
    return null;
  }

  if (!loaded) return <KerangkaHalaman />;

  return (
    <Halaman>
      <KepalaHalaman ikon={Activity} judul="Monitoring" deskripsi="Kiriman waktu pelayanan (task) tiap antrean ke Antrol BPJS">
        <BadgeNada tone="slate">Kiriman simulasi</BadgeNada>
        {bisaDikirim > 0 && (
          <Button
            size="xs"
            className={cn(SENTUH, TOMBOL_UTAMA)}
            onClick={() => toast.success(`${resendBelumTerkirim()} task terkirim`, "Semua task yang gagal dan antre sudah dikirim ulang.")}
          >
            <RotateCw aria-hidden="true" />
            Kirim ulang semua ({bisaDikirim})
          </Button>
        )}
      </KepalaHalaman>

      <RingkasanKirim data={ringkas} saring={saring} onSaring={setSaring} />
      <WaktuTahap tahap={tahap} tungguPoli={tungguPoli} />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className={KARTU}>
          <section aria-labelledby={`${id}-daftar`} className="flex flex-col gap-3 py-4">
            <KepalaKartu judulId={`${id}-daftar`} judul="Antrean hari ini" deskripsi="Yang gagal terkirim di atas, lalu yang terbaru" />
            {semua.length === 0 ? (
              <KosongData ikon={Ticket} judul="Belum ada antrean hari ini" deskripsi="Task mulai tercatat begitu pasien mengambil nomor antrean.">
                <Button asChild size="xs" variant="secondary">
                  <Link href="/ehis-antrian/antrean">Buka antrean list</Link>
                </Button>
              </KosongData>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 px-4">
                  <KolomSaring id={`${id}-cari`} value={q} onChange={setQ} label="Cari antrean" placeholder="Nomor, nama, No. RM, atau kode booking" />
                  <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
                    {adaSaring ? `${rows.length} dari ${semua.length}` : semua.length} antrean
                  </p>
                </div>
                {rows.length === 0 ? (
                  <SaringKosong
                    pesan="Tidak ada antrean yang cocok dengan saringan."
                    onReset={() => {
                      setSaring("semua");
                      setQ("");
                    }}
                  />
                ) : (
                  <DaftarMonitor
                    rows={rows}
                    terpilih={lebar ? (rec?.kodebooking ?? null) : null}
                    onPilih={(kode) => {
                      setPilih(kode);
                      if (!lebar) setSheet(true);
                    }}
                  />
                )}
              </>
            )}
          </section>
        </Card>

        {lebar && rec && (
          <Card className={cn(KARTU, "sticky top-4 max-h-[calc(100dvh-6rem)] overflow-y-auto")}>
            <section aria-labelledby={`${id}-rinci`} className="flex flex-col gap-2 p-4">
              <h2 id={`${id}-rinci`} className="text-sm font-semibold tabular-nums">
                {rec.nomorAntrean}, {namaAntrean(rec)}
              </h2>
              <DetailMonitor rec={rec} aksi={aksi} />
            </section>
          </Card>
        )}
      </div>

      <Sheet open={sheet && !lebar && rec !== null} onOpenChange={setSheet}>
        <SheetContent data-accent="emerald" className="w-full gap-0 border-0 sm:max-w-md">
          {rec && (
            <>
              <SheetHeader className="gap-0.5 pr-12 pb-2">
                <SheetTitle className="text-sm font-semibold tabular-nums">
                  {rec.nomorAntrean}, {namaAntrean(rec)}
                </SheetTitle>
                <SheetDescription className="text-xs">Garis waktu task dan status kirimnya</SheetDescription>
              </SheetHeader>
              <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
                <DetailMonitor rec={rec} aksi={aksi} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {koreksi && recKoreksi && taskKoreksi && (
        <KoreksiWaktuDialog
          key={koreksi.n}
          rec={recKoreksi}
          task={taskKoreksi}
          open={koreksi.buka}
          onOpenChange={(buka) => setKoreksi({ ...koreksi, buka })}
          onSimpan={simpanKoreksi}
        />
      )}
    </Halaman>
  );
}
