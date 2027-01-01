"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { URGENCY_CONFIG } from "@/components/shared/medical-records/konsultasi/konsultasiShared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { getKonsultasi, jawabKonsultasi, terimaKonsultasi, type KonsultasiWorklistDTO } from "@/lib/api/konsultasi/konsultasi";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { FormJawaban, HasilJawaban } from "./JawabanKonsultasi";
import { RingkasanKonsultasi } from "./RingkasanKonsultasi";

const SBAR = [
  { medan: "situation", label: "Kondisi saat ini" },
  { medan: "background", label: "Riwayat, diagnosis, dan pemeriksaan" },
  { medan: "assessment", label: "Penilaian dokter peminta" },
  { medan: "recommendation", label: "Yang diminta" },
] as const;

function Permintaan({ konsultasi }: { konsultasi: KonsultasiWorklistDTO }) {
  return (
    <Card className={cn(KARTU, "gap-3 p-4")}>
      <h2 className="text-sm font-semibold text-slate-900">Permintaan</h2>
      <dl className="flex flex-col gap-3">
        {SBAR.map(({ medan, label }) => konsultasi[medan] && (
          <div key={medan}>
            <dt className="text-[11px] font-medium text-slate-600">{label}</dt>
            <dd className="mt-0.5 text-xs/relaxed whitespace-pre-line text-slate-900">{konsultasi[medan]}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function BagianJawaban({ konsultasi: { status, jawaban, waktuDijawab, bisaMenjawab }, onJawab }: {
  konsultasi: KonsultasiWorklistDTO;
  onJawab: Parameters<typeof FormJawaban>[0]["onJawab"];
}) {
  if (jawaban) return <HasilJawaban jawaban={jawaban} pukul={waktuDijawab} />;
  if (!bisaMenjawab) return <Catatan>Konsultasi ini dijawab dokter SMF yang dituju.</Catatan>;
  return status === "Terkirim" ? <Catatan>Terima konsultasinya dulu, lalu isian jawaban terbuka di sini.</Catatan> : <FormJawaban onJawab={onJawab} />;
}

export function HalamanKonsultasi({ konsultasiId }: { konsultasiId: string }) {
  const router = useRouter();
  const { data: k, galat, muat, ganti } = useMuat(useCallback((signal: AbortSignal) => getKonsultasi(konsultasiId, signal), [konsultasiId]));

  function kembali() {
    if (window.history.length > 1) router.back();
    else router.push("/ehis-care");
  }

  return (
    <div data-accent="emerald" className="@container flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="ghost" size="icon-xs" onClick={kembali} className={SENTUH}>
          <ArrowLeft aria-hidden="true" /><span className="sr-only">Kembali</span>
        </Button>
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="truncate text-sm font-semibold">{k ? `Konsultasi ${k.pasienNama}` : "Konsultasi"}</h1>
          <p className="truncate text-xs text-muted-foreground tabular-nums">{k ? `${k.noRM} · ${k.noKunjungan}` : "Permintaan dari dokter yang merawat"}</p>
        </div>
        {k && <span className={cn("inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-semibold", URGENCY_CONFIG[k.urgency].badge)}>{k.urgency}</span>}
      </header>

      {galat && !k && <GalatSederhana judul="Konsultasi ini tidak bisa dibuka" pesan={galat} onUlang={() => void muat()} />}
      {!k && !galat && <Skeleton aria-label="Memuat konsultasi" className="h-96 rounded-xl bg-white" />}
      {k && (
        <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <Permintaan konsultasi={k} />
            <Card className={cn(KARTU, "gap-3 p-4")}>
              <h2 className="text-sm font-semibold text-slate-900">Jawaban</h2>
              <BagianJawaban
                konsultasi={k}
                onJawab={async (isi) => {
                  ganti(await jawabKonsultasi(konsultasiId, isi));
                  toast.success("Jawaban terkirim", "Juga tertulis di CPPT pasien");
                }}
              />
            </Card>
          </div>
          <RingkasanKonsultasi
            konsultasi={k}
            onTerima={async () => {
              ganti(await terimaKonsultasi(konsultasiId));
              toast.success("Konsultasi diterima", "Isi jawabannya sesudah memeriksa pasien");
            }}
          />
        </div>
      )}
    </div>
  );
}
