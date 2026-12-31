import { CheckCircle2, CircleX, Hourglass, type LucideIcon } from "lucide-react";
import { HASIL_JAWABAN, type Jawaban } from "@/lib/intensif/jawaban";
import type { JawabanIntensifDTO } from "@/lib/schemas/intensif/jawaban";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

const NADA: Record<Jawaban, { ikon: LucideIcon; kelas: string }> = {
  Terima: { ikon: CheckCircle2, kelas: "bg-emerald-50 text-emerald-950" },
  Tunda: { ikon: Hourglass, kelas: "bg-amber-50 text-amber-950" },
  Tolak: { ikon: CircleX, kelas: "bg-rose-50 text-rose-950" },
};

export function KetJawaban({ jawaban: { jawaban, dokter, dijawabAt, alasan }, menungguTiba = false, className }: {
  jawaban: JawabanIntensifDTO;
  menungguTiba?: boolean;
  className?: string;
}) {
  const { ikon: Ikon, kelas } = NADA[jawaban];
  return (
    <div className={cn("flex items-start gap-1.5 rounded-lg px-2.5 py-2 text-[11px]/relaxed", kelas, className)}>
      <Ikon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <p className="min-w-0 wrap-anywhere tabular-nums">
        <span className="font-semibold">{HASIL_JAWABAN[jawaban]}</span> {dokter}, {waktuSingkat(dijawabAt)}
        {menungguTiba && jawaban === "Terima" && ". Menunggu pasien tiba"}
        {alasan && <span className="block">{alasan}</span>}
      </p>
    </div>
  );
}
