import type { ReactNode } from "react";
import { Check, ExternalLink, UserCheck } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { STATUS_STEPS, URGENCY_CONFIG } from "@/components/shared/medical-records/konsultasi/konsultasiShared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import type { KonsultasiWorklistDTO } from "@/lib/api/konsultasi/konsultasi";
import { alamatRekam, HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";
import { tanggalKalender } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

const Baris = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className="text-slate-600">{label}</dt>
    <dd className="min-w-0 text-slate-900">{children}</dd>
  </>
);

function Tahapan({ konsultasi: k }: { konsultasi: KonsultasiWorklistDTO }) {
  const kini = STATUS_STEPS.indexOf(k.status);
  const waktu = [`${tanggalKalender(k.tanggalRequest)}, ${k.waktuRequest}`, k.waktuDiterima, k.waktuDijawab, k.waktuSelesai];
  return (
    <ol aria-label="Tahap konsultasi" className="flex flex-col gap-2 text-xs">
      {STATUS_STEPS.map((tahap, i) => (
        <li key={tahap} aria-current={i === kini ? "step" : undefined} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 tabular-nums",
              i <= kini && "bg-emerald-600 text-white",
            )}
          >
            {i <= kini ? <Check className="size-3" /> : i + 1}
          </span>
          <span className={cn("flex-1", i <= kini ? "font-medium text-slate-900" : "text-slate-600")}>{tahap}</span>
          <span className="text-[11px] text-slate-600 tabular-nums">{i <= kini && waktu[i]}</span>
        </li>
      ))}
    </ol>
  );
}

export function RingkasanKonsultasi({ konsultasi: k, onTerima }: { konsultasi: KonsultasiWorklistDTO; onTerima: () => Promise<void> }) {
  const { memproses, galat, jalankan } = useAksi();
  return (
    <Card className={cn(KARTU, "gap-4 p-4 @3xl:sticky @3xl:top-4")}>
      <Tahapan konsultasi={k} />
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-t border-slate-100 pt-3 text-xs">
        <Baris label="Tujuan">SMF {k.smfNama}</Baris>
        <Baris label="Dokter">{k.dokterKonsultan ?? "Semua dokter SMF"}</Baris>
        <Baris label="Peminta">{k.dokterPeminta}</Baris>
        <Baris label="Pasien di">{HALAMAN_AREA[k.area].label}</Baris>
        <Baris label="Batas jawab">{URGENCY_CONFIG[k.urgency].time}</Baris>
      </dl>
      {k.status === "Terkirim" && k.bisaMenjawab && (
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
          <p className="text-[11px]/relaxed text-slate-600">Sesudah diterima, rekam medis pasien ini bisa Anda buka.</p>
          <Button type="button" size="xs" aria-disabled={memproses} onClick={() => void jalankan(onTerima)} className={cn(SENTUH, TOMBOL_UTAMA, "self-start")}>
            {memproses ? <Spinner aria-hidden="true" /> : <UserCheck aria-hidden="true" />}
            {memproses ? "Menerima…" : "Terima konsultasi"}
          </Button>
        </div>
      )}
      {k.bisaDibuka && (
        <Button asChild variant="outline" size="xs" className={cn(SENTUH, "self-start bg-white")}>
          <a href={alamatRekam(k.area, k.kunjunganId)} target="_blank" rel="noopener">
            Buka rekam medis <ExternalLink aria-hidden="true" /><span className="sr-only">(di tab baru)</span>
          </a>
        </Button>
      )}
      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{galat}</p>
    </Card>
  );
}
