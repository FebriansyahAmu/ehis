import { useId, useState, type FormEvent } from "react";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { namaPasien } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { cn } from "@/lib/ui/utils";
import { TombolAksi } from "./TombolAksi";

type Jenis = "batal" | "tidakHadir";

const JENIS: { nilai: Jenis; label: string; ket: string }[] = [
  { nilai: "batal", label: "Batal", ket: "Dibatalkan pasien atau petugas" },
  { nilai: "tidakHadir", label: "Tidak hadir", ket: "Tidak datang saat dipanggil" },
];
const ALASAN = ["Pasien membatalkan", "Salah pilih poli atau dokter", "Antrean ganda", "Pasien pulang"] as const;
const MAKS_CATATAN = 150;
const RADIO = "text-rose-600 data-[state=checked]:border-rose-600 [&_svg]:fill-rose-600";

interface Props {
  antrean: AntreanDTO;
  open: boolean;
  berjalan: boolean;
  onOpenChange: (buka: boolean) => void;
  onBatal: (alasan: string) => void;
  onTidakHadir: () => void;
}

export function BatalModal({ antrean, open, berjalan, onOpenChange, onBatal, onTidakHadir }: Props) {
  const id = useId();
  const [jenis, setJenis] = useState<Jenis>(antrean.panggilanKe > 1 ? "tidakHadir" : "batal");
  const [alasan, setAlasan] = useState<string>(ALASAN[0]);
  const [catatan, setCatatan] = useState("");

  function kirim(e: FormEvent) {
    e.preventDefault();
    if (jenis === "tidakHadir") onTidakHadir();
    else onBatal([alasan, catatan.trim()].filter(Boolean).join(": "));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-accent="rose" className="gap-0 border-0 p-0 text-foreground sm:max-w-md">
        <form onSubmit={kirim}>
          <DialogHeader className="px-5 pt-5 text-left">
            <div className="flex items-center gap-3 pr-6">
              <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                <XCircle className="size-4" />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-sm font-semibold">Hentikan antrean</DialogTitle>
                <DialogDescription className="truncate text-xs tabular-nums">
                  {antrean.nomor} · {namaPasien(antrean)}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-5 py-4">
            <p className="rounded-xl bg-slate-50 p-3 text-xs/relaxed text-muted-foreground">
              Nomor ini tidak bisa dipanggil lagi. Bila antreannya sudah terdaftar di BPJS, pembatalannya ikut dilaporkan.
            </p>

            <fieldset>
              <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Jenis</legend>
              <RadioGroup value={jenis} onValueChange={(v) => setJenis(v as Jenis)} className="grid grid-cols-2 gap-2">
                {JENIS.map((j) => (
                  <Label
                    key={j.nilai}
                    htmlFor={`${id}-${j.nilai}`}
                    className={cn(
                      "flex cursor-pointer items-start gap-2 rounded-xl bg-slate-50 p-3 font-normal transition-colors hover:bg-slate-100",
                      "has-data-[state=checked]:bg-rose-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-rose-200",
                    )}
                  >
                    <RadioGroupItem id={`${id}-${j.nilai}`} value={j.nilai} className={cn("mt-0.5 bg-white", RADIO)} />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-xs font-semibold">{j.label}</span>
                      <span className="text-[11px] text-muted-foreground">{j.ket}</span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            </fieldset>

            {jenis === "batal" && (
              <>
                <fieldset>
                  <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Alasan</legend>
                  <RadioGroup value={alasan} onValueChange={setAlasan} className="gap-1">
                    {ALASAN.map((teks, i) => (
                      <Label
                        key={teks}
                        htmlFor={`${id}-alasan-${i}`}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-normal hover:bg-slate-50"
                      >
                        <RadioGroupItem id={`${id}-alasan-${i}`} value={teks} className={RADIO} />
                        {teks}
                      </Label>
                    ))}
                  </RadioGroup>
                </fieldset>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${id}-catatan`} className="text-[11px] font-medium text-muted-foreground">
                    Catatan <span className="font-normal">(opsional)</span>
                  </Label>
                  <Textarea
                    id={`${id}-catatan`}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    rows={2}
                    maxLength={MAKS_CATATAN}
                    placeholder="Contoh: pindah ke jadwal sore"
                    aria-describedby={`${id}-bantu`}
                    className="min-h-16 resize-none rounded-xl border-0 bg-slate-100 text-xs shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-xs"
                  />
                  <p id={`${id}-bantu`} className="text-[11px] text-muted-foreground tabular-nums">
                    Tercatat di riwayat loket · {catatan.length}/{MAKS_CATATAN}
                  </p>
                </div>
              </>
            )}
          </div>

          <DialogFooter className="px-5 pb-5">
            <Button type="button" size="sm" variant="secondary" className="h-8 text-xs" onClick={() => onOpenChange(false)}>
              Kembali
            </Button>
            <TombolAksi type="submit" size="sm" gaya="bahaya" ikon={XCircle} berjalan={berjalan} className="h-8 text-xs">
              {jenis === "batal" ? "Batalkan antrean" : "Tandai tidak hadir"}
            </TombolAksi>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
