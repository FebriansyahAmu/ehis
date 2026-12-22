import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cariPilihan } from "@/lib/antrean/apm/rencana";
import { cn } from "@/lib/ui/utils";
import { langkahLayar, type ApmState, type NamaLayar } from "./apmState";

const KELAS = "flex h-14 w-full min-w-0 items-center justify-start gap-3 rounded-xl px-3";

const isiLangkah = ({ pasien, rencana, booking }: ApmState): Partial<Record<NamaLayar, string | null>> => ({
  cari: pasien?.nama ?? booking?.nama,
  tujuan: cariPilihan(pasien?.jadwal ?? [], rencana?.slotId ?? null)?.poli.nama,
  booking: booking?.kodebooking,
});

function BadanLangkah({ label, nomor, lewat, aktif, isi }: {
  label: string;
  nomor: number;
  lewat: boolean;
  aktif: boolean;
  isi?: string | null;
}) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-sm font-semibold tabular-nums",
          lewat && "border-primary/30 bg-primary/10 text-primary",
          aktif && "border-primary bg-primary text-primary-foreground",
        )}
      >
        {lewat ? <Check className="size-4" /> : nomor}
      </span>
      <span className={cn("min-w-0 text-left leading-tight", !aktif && "@max-2xl:sr-only")}>
        <span className={cn("block truncate text-base", aktif ? "font-semibold" : "font-normal")}>{label}</span>
        {lewat && isi && <span className="block truncate text-sm font-normal text-muted-foreground">{isi}</span>}
      </span>
    </>
  );
}

export function LangkahApm({ state, onKe }: { state: ApmState; onKe: (layar: NamaLayar) => void }) {
  const langkah = langkahLayar(state);
  if (langkah.length === 0) return null;
  const kini = langkah.findIndex((l) => l.layar === state.layar);
  const isi = isiLangkah(state);

  return (
    <nav aria-label="Langkah pendaftaran" className="shrink-0 border-b border-border bg-background px-6 py-2">
      <ol className="mx-auto flex max-w-5xl gap-2">
        {langkah.map(({ label, layar }, i) => {
          const lewat = i < kini;
          const aktif = i === kini;
          const badan = <BadanLangkah label={label} nomor={i + 1} lewat={lewat} aktif={aktif} isi={isi[layar]} />;
          return (
            <li
              key={layar}
              aria-current={aktif ? "step" : undefined}
              className={cn("min-w-0 flex-1", !aktif && "@max-2xl:flex-none")}
            >
              {lewat ? (
                <Button variant="ghost" className={KELAS} onClick={() => onKe(layar)}>
                  <span className="sr-only">Ubah</span>
                  {badan}
                </Button>
              ) : (
                <div className={cn(KELAS, !aktif && "text-muted-foreground")}>{badan}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
