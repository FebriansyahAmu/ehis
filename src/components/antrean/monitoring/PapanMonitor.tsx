import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { RotateCw, Ticket } from "lucide-react";
import { KepalaKartu, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, KolomSaring } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useDialog } from "@/hooks/useDialog";
import {
  keadaanKirim,
  lamaTahap,
  ringkasMonitor,
  tungguSampaiPoli,
  urutkanMonitor,
} from "@/lib/antrean/monitoring/monitoring";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { memuatKata, namaPasien, type DaftarAntrean } from "@/lib/antrean/papan/papan";
import type { TaskId } from "@/lib/schemas/antrean/nilai";
import { useMediaQuery } from "@/lib/ui/useMediaQuery";
import { cn } from "@/lib/ui/utils";
import { SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { DaftarMonitor } from "./DaftarMonitor";
import { DetailMonitor, type AksiTask } from "./DetailMonitor";
import { KoreksiWaktuDialog } from "./KoreksiWaktuDialog";
import { RingkasanKirim, type SaringKirim } from "./RingkasanKirim";
import { WaktuTahap } from "./WaktuTahap";
import type { useAksiKirim } from "./useMonitoring";

interface Props {
  antrean: DaftarAntrean;
  judul: string;
  boleh: boolean;
  aksi: ReturnType<typeof useAksiKirim>;
  onKirimSemua: () => void;
}

export function PapanMonitor({ antrean, judul, boleh, aksi, onKirimSemua }: Props) {
  const id = useId();
  const lebar = useMediaQuery("(min-width: 80rem)");
  const [saring, setSaring] = useState<SaringKirim>("semua");
  const [cari, setCari] = useState("");
  const [terpilih, setTerpilih] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const koreksi = useDialog<{ antreanId: string; taskid: TaskId }>();

  const semua = useMemo(() => urutkanMonitor(antrean.values()), [antrean]);
  const ringkasan = useMemo(() => ringkasMonitor(semua), [semua]);

  const kata = cari.trim().toLowerCase();
  const daftar = semua.filter(
    (a) => (saring === "semua" || keadaanKirim(a.tasks) === saring) && (kata === "" || memuatKata(a, kata)),
  );
  const rinci = (terpilih && antrean.get(terpilih)) || daftar[0] || null;
  const dikoreksi = koreksi.isi && antrean.get(koreksi.isi.antreanId);
  const taskDikoreksi = dikoreksi?.tasks.find((t) => t.taskid === koreksi.isi?.taskid);

  const aksiTask: AksiTask = {
    boleh,
    sibuk: aksi.sibuk,
    onKirimUlang: (taskIds) => void aksi.kirimUlang({ taskIds }),
    onKoreksi: (antreanId, taskid) => koreksi.tampilkan({ antreanId, taskid }),
  };

  return (
    <>
      <RingkasanKirim data={ringkasan} saring={saring} onSaring={setSaring} />
      <WaktuTahap tahap={lamaTahap(semua)} tungguPoli={tungguSampaiPoli(semua)} />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className={KARTU}>
          <section aria-labelledby={`${id}-daftar`} className="flex flex-col gap-3 py-4">
            <KepalaKartu judulId={`${id}-daftar`} judul={judul} deskripsi="Yang perlu dikirim ulang di atas, lalu yang terbaru">
              {boleh && ringkasan.perluUlang > 0 && (
                <Button size="xs" aria-disabled={aksi.sibuk} className={cn(SENTUH, TOMBOL_UTAMA)} onClick={onKirimSemua}>
                  <RotateCw aria-hidden="true" />
                  Kirim ulang semua ({ringkasan.perluUlang})
                </Button>
              )}
            </KepalaKartu>
            {semua.length === 0 ? (
              <KosongData
                ikon={Ticket}
                judul="Belum ada task"
                deskripsi="Task tercatat begitu pasien mengambil nomor antrean atau check-in."
              >
                <Button asChild size="xs" variant="secondary">
                  <Link href="/ehis-antrian/antrean">Buka antrean list</Link>
                </Button>
              </KosongData>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 px-4">
                  <KolomSaring
                    id={`${id}-cari`}
                    value={cari}
                    onChange={setCari}
                    label="Cari antrean"
                    placeholder="Nomor, nama, No. RM, atau kode booking"
                  />
                  <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
                    {daftar.length < semua.length ? `${daftar.length} dari ${semua.length}` : semua.length} antrean
                  </p>
                </div>
                {daftar.length === 0 ? (
                  <SaringKosong
                    pesan="Tidak ada antrean yang cocok dengan saringan."
                    onReset={() => {
                      setSaring("semua");
                      setCari("");
                    }}
                  />
                ) : (
                  <DaftarMonitor
                    daftar={daftar}
                    terpilih={lebar ? (rinci?.id ?? null) : null}
                    onPilih={(antreanId) => {
                      setTerpilih(antreanId);
                      setSheet(!lebar);
                    }}
                  />
                )}
              </>
            )}
          </section>
        </Card>

        {lebar && rinci && (
          <Card className={cn(KARTU, "sticky top-4 max-h-[calc(100dvh-6rem)] overflow-y-auto")}>
            <section aria-labelledby={`${id}-rinci`} className="flex flex-col gap-2 p-4">
              <h2 id={`${id}-rinci`} className="text-sm font-semibold tabular-nums">
                {nomorTampil(rinci)}, {namaPasien(rinci)}
              </h2>
              <DetailMonitor antrean={rinci} aksi={aksiTask} />
            </section>
          </Card>
        )}
      </div>

      <Sheet open={sheet && !lebar && rinci !== null} onOpenChange={setSheet}>
        <SheetContent data-accent="emerald" className="w-full gap-0 border-0 sm:max-w-md">
          {rinci && (
            <>
              <SheetHeader className="gap-0.5 pr-12 pb-2">
                <SheetTitle className="text-sm font-semibold tabular-nums">
                  {nomorTampil(rinci)}, {namaPasien(rinci)}
                </SheetTitle>
                <SheetDescription className="text-xs">Garis waktu task dan status kirimnya</SheetDescription>
              </SheetHeader>
              <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
                <DetailMonitor antrean={rinci} aksi={aksiTask} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {dikoreksi && taskDikoreksi && (
        <KoreksiWaktuDialog
          key={koreksi.ke}
          antrean={dikoreksi}
          task={taskDikoreksi}
          buka={koreksi.buka}
          onBuka={koreksi.setBuka}
          onSimpan={(waktu, alasan) => aksi.koreksi(taskDikoreksi, waktu, alasan)}
        />
      )}
    </>
  );
}
