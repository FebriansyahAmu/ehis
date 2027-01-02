import { useState } from "react";
import { BadgeCheck, Clock, PenLine, RefreshCw, type LucideIcon } from "lucide-react";
import { DialogKonfirmasi, TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { sahkanLembarPantau } from "@/lib/api/intensif/pantau";
import { kirimPasti, perluMuatUlang } from "@/lib/draf/kirimPasti";
import { perluDisahkan, type KeadaanPengesahan } from "@/lib/intensif/pantau/pengesahan";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { tanggalKalender } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { tanggalSingkat, tulisPengesahan } from "./teksPengesahan";

interface Props {
  kunjunganId: string;
  lembar: Pick<LembarPantauDTO, "tanggal" | "akhirAt" | "pengesahan">;
  onPilihTanggal: (tanggal: string) => void;
  muat: () => unknown;
}

const TAMPIL: Record<KeadaanPengesahan, { ikon: LucideIcon; nada: string; warnaIkon: string }> = {
  Sah: { ikon: BadgeCheck, nada: "bg-emerald-50 text-emerald-950", warnaIkon: "text-emerald-700" },
  Berubah: { ikon: RefreshCw, nada: "bg-amber-50 text-amber-950", warnaIkon: "text-amber-700" },
  Belum: { ikon: PenLine, nada: "bg-slate-50 text-slate-800", warnaIkon: "text-slate-600" },
  Berjalan: { ikon: Clock, nada: "bg-slate-50 text-slate-700", warnaIkon: "text-slate-600" },
  Kosong: { ikon: Clock, nada: "bg-slate-50 text-slate-700", warnaIkon: "text-slate-600" },
};
const PALING_BANYAK = 4;

export function BilahPengesahan({ kunjunganId, lembar: { tanggal, akhirAt, pengesahan }, onPilihTanggal, muat }: Props) {
  const [bertanya, setBertanya] = useState(false);
  const { memproses, galat, jalankan } = useAksi();
  const { keadaan, terakhir, perubahanAt, boleh, belum } = pengesahan;
  const lain = belum.filter((hari) => hari !== tanggal);
  const bisaDisahkan = boleh && perubahanAt !== null && perluDisahkan(keadaan);
  const teks = tulisPengesahan(keadaan, { terakhir, akhirAt, boleh });
  if (!teks && lain.length === 0) return null;
  const { ikon: Ikon, nada, warnaIkon } = TAMPIL[keadaan];

  async function sahkan() {
    if (perubahanAt === null) return;
    await jalankan(async () => {
      try {
        await kirimPasti(`sahkan-lembar:${kunjunganId}`, { tanggal, perubahanAt }, (isi, id) => sahkanLembarPantau(kunjunganId, isi, id));
      } catch (e) {
        if (perluMuatUlang(e)) muat();
        throw e;
      }
      toast.success("Lembar pantau disahkan", tanggalKalender(tanggal));
      muat();
    });
  }

  return (
    <section aria-label="Pengesahan lembar" className={cn("mb-2 rounded-lg px-3 py-2 text-xs/relaxed tabular-nums", nada)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {teks && (
          <p className="flex min-w-0 flex-1 basis-56 items-start gap-1.5">
            <Ikon aria-hidden="true" className={cn("mt-0.5 size-3.5 shrink-0", warnaIkon)} />
            <span className="min-w-0 break-words">{teks}</span>
          </p>
        )}
        {bisaDisahkan && (
          <Button type="button" size="xs" aria-disabled={memproses} className={cn(SENTUH, TOMBOL_UTAMA)} onClick={() => !memproses && setBertanya(true)}>
            {memproses && <Spinner aria-hidden="true" />}
            {keadaan === "Berubah" ? "Sahkan ulang" : "Sahkan lembar"}
          </Button>
        )}
        {lain.length > 0 && (
          <div role="group" aria-label="Lembar lain yang belum disahkan" className="flex flex-wrap items-center gap-1">
            <span className="text-[11px]">Belum disahkan:</span>
            {lain.slice(0, PALING_BANYAK).map((hari) => (
              <Button key={hari} type="button" variant="outline" size="xs" className={cn(SENTUH, "bg-white")} onClick={() => onPilihTanggal(hari)}>{tanggalSingkat(hari)}</Button>
            ))}
            {lain.length > PALING_BANYAK && <span className="text-[11px]">dan {lain.length - PALING_BANYAK} lainnya</span>}
          </div>
        )}
      </div>
      <p role="alert" className="mt-1 text-rose-800 empty:hidden">{galat}</p>
      <DialogKonfirmasi
        open={bertanya}
        onOpenChange={setBertanya}
        judul={`Sahkan lembar ${tanggalKalender(tanggal)}?`}
        deskripsi="Nama Anda tercatat sebagai dokter yang sudah memeriksa isi lembar ini. Bila isinya dikoreksi sesudahnya, lembar perlu disahkan lagi."
        aksi="Sahkan"
        onSetuju={() => void sahkan()}
      />
    </section>
  );
}
