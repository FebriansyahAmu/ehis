import { useId } from "react";
import { BadgeCheck, PhoneCall } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { useSaat } from "@/hooks/useSaat";
import { lewatKonfirmasi } from "@/lib/resep/instruksi";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

export interface ButirKonfirmasi {
  id: string;
  subjek: string;
  keputusan: string;
  alasan: string | null;
  penilai: string;
  dinilaiAt: string;
}

export function PanelKonfirmasi({ daftar, onKonfirmasi, className }: {
  daftar: readonly ButirKonfirmasi[];
  onKonfirmasi: (butir: ButirKonfirmasi) => Promise<void>;
  className?: string;
}) {
  const id = useId();
  const { memproses, galat, jalankan } = useAksi();
  const saat = useSaat();
  if (daftar.length === 0) return null;
  return (
    <section aria-labelledby={id} className={cn("rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200 ring-inset", className)}>
      <h2 id={id} className="flex items-center gap-2 text-xs font-semibold text-amber-950 tabular-nums">
        <PhoneCall aria-hidden="true" className="size-3.5 shrink-0" />
        {daftar.length} keputusan intensif menunggu konfirmasi Anda
      </h2>
      <ul className="mt-1.5 space-y-2">
        {daftar.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className="min-w-0 flex-1 basis-56 text-xs/relaxed text-slate-900">
              <span className="font-medium">{b.subjek}: {b.keputusan}</span>
              {b.alasan && <span className="block text-slate-700">Alasan: {b.alasan}</span>}
              <span className="block text-[11px] text-slate-700 tabular-nums">
                {waktuSingkat(b.dinilaiAt)}, dicatat {b.penilai}
                {lewatKonfirmasi({ dokterPegawaiId: null, pada: b.dinilaiAt, dikonfirmasi: null }, saat) && <span className="font-semibold text-rose-800">. Sudah lewat 24 jam</span>}
              </span>
            </p>
            <Button
              type="button"
              variant="outline"
              size="xs"
              aria-disabled={memproses}
              aria-label={`Konfirmasi ${b.subjek}: ${b.keputusan}, ${waktuSingkat(b.dinilaiAt)}`}
              onClick={() => void jalankan(() => onKonfirmasi(b))}
              className={cn(SENTUH, "shrink-0 bg-white")}
            >
              {memproses ? <Spinner aria-hidden="true" /> : <BadgeCheck aria-hidden="true" />} Benar, konfirmasi
            </Button>
          </li>
        ))}
      </ul>
      <p role="alert" className="mt-1.5 text-[11px] text-rose-800 empty:hidden">{galat}</p>
    </section>
  );
}
