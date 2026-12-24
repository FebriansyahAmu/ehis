import { useId, useState, type FormEvent } from "react";
import { XCircle } from "lucide-react";
import { PilihAlasan, RADIO_BAHAYA, teksAlasan, type Alasan } from "@/components/shared/alasan/PilihAlasan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { namaPasien, type Penghentian } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { cn } from "@/lib/ui/utils";
import { TombolAksi } from "./TombolAksi";

type Jenis = keyof Penghentian;

const JENIS: { nilai: Jenis; label: string; ket: string }[] = [
  { nilai: "batal", label: "Batal", ket: "Dibatalkan pasien atau petugas" },
  { nilai: "tidakHadir", label: "Tidak hadir", ket: "Tidak datang saat dipanggil" },
];
const ALASAN = ["Pasien membatalkan", "Salah pilih poli atau dokter", "Antrean ganda", "Pasien pulang"] as const;

const jenisAwal = ({ batal, tidakHadir }: Penghentian, panggilanKe: number): Jenis =>
  batal && !(tidakHadir && panggilanKe > 1) ? "batal" : "tidakHadir";

const akibat = ({ kunjunganId }: AntreanDTO): string =>
  kunjunganId
    ? "Nomor ini tidak bisa dipanggil lagi, dan kunjungan pasien ikut dibatalkan. Bila pasien datang lagi, daftarkan kunjungan baru."
    : "Nomor ini tidak bisa dipanggil lagi. Bila antreannya sudah terdaftar di BPJS, pembatalannya ikut dilaporkan.";

interface Props {
  antrean: AntreanDTO;
  henti: Penghentian;
  open: boolean;
  berjalan: boolean;
  onOpenChange: (buka: boolean) => void;
  onBatal: (alasan: string) => void;
  onTidakHadir: () => void;
}

export function BatalModal({ antrean, henti, open, berjalan, onOpenChange, onBatal, onTidakHadir }: Props) {
  const id = useId();
  const [dipilih, setDipilih] = useState<Jenis>(() => jenisAwal(henti, antrean.panggilanKe));
  const [alasan, setAlasan] = useState<Alasan>({ pilihan: ALASAN[0], catatan: "" });
  const memilih = henti.batal && henti.tidakHadir;
  const jenis = henti[dipilih] ? dipilih : JENIS.find(({ nilai }) => henti[nilai])?.nilai;

  function kirim(e: FormEvent) {
    e.preventDefault();
    if (jenis === "tidakHadir") onTidakHadir();
    if (jenis === "batal") onBatal(teksAlasan(alasan));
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
                <DialogTitle className="text-sm font-semibold">
                  {memilih || jenis !== "tidakHadir" ? "Hentikan antrean" : "Pasien tidak hadir?"}
                </DialogTitle>
                <DialogDescription className="truncate text-xs tabular-nums">
                  {nomorTampil(antrean)} · {namaPasien(antrean)}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-5 py-4">
            <p className="rounded-xl bg-slate-50 p-3 text-xs/relaxed text-muted-foreground">
              {jenis ? akibat(antrean) : "Antrean ini baru saja diubah petugas lain, jadi tidak bisa dihentikan lagi dari sini."}
            </p>

            {memilih && (
              <fieldset>
                <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Jenis</legend>
                <RadioGroup value={jenis} onValueChange={(v) => setDipilih(v as Jenis)} className="grid grid-cols-2 gap-2">
                  {JENIS.map((j) => (
                    <Label
                      key={j.nilai}
                      htmlFor={`${id}-${j.nilai}`}
                      className={cn(
                        "flex cursor-pointer items-start gap-2 rounded-xl bg-slate-50 p-3 font-normal transition-colors hover:bg-slate-100",
                        "has-data-[state=checked]:bg-rose-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-rose-200",
                      )}
                    >
                      <RadioGroupItem id={`${id}-${j.nilai}`} value={j.nilai} className={cn("mt-0.5 bg-white", RADIO_BAHAYA)} />
                      <span className="flex flex-col gap-0.5">
                        <span className="text-xs font-semibold">{j.label}</span>
                        <span className="text-[11px] text-muted-foreground">{j.ket}</span>
                      </span>
                    </Label>
                  ))}
                </RadioGroup>
              </fieldset>
            )}

            {jenis === "batal" && (
              <PilihAlasan
                daftar={ALASAN}
                nilai={alasan}
                onUbah={setAlasan}
                contoh="Contoh: pindah ke jadwal sore"
                tercatatDi="Tercatat di riwayat loket"
              />
            )}
          </div>

          <DialogFooter className="px-5 pb-5">
            <Button
              type="button"
              autoFocus
              size="sm"
              variant="secondary"
              className="h-8 text-xs"
              onClick={() => onOpenChange(false)}
            >
              Kembali
            </Button>
            {jenis && (
              <TombolAksi type="submit" size="sm" gaya="bahaya" ikon={XCircle} berjalan={berjalan} className="h-8 text-xs">
                {jenis === "batal" ? "Batalkan antrean" : "Tandai tidak hadir"}
              </TombolAksi>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
