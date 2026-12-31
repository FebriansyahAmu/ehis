import { CircleCheck, Hourglass, ListTodo, type LucideIcon } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { IkonKelas } from "@/components/shared/bed/KelasChip";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Card } from "@/components/ui/card";
import { SEBUTAN_SYARAT, type Syarat } from "@/lib/intensif/keluar";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type { KeluarIntensifDTO } from "@/lib/schemas/intensif/keluar";
import type { MutasiDTO } from "@/lib/schemas/mutasi";
import { cn } from "@/lib/ui/utils";

export type CaraKeluar = "Pindah" | "Rujuk" | "Pulang";

const OPSI: { value: CaraKeluar; label: string }[] = [
  { value: "Pindah", label: "Pindah ruangan" },
  { value: "Rujuk", label: "Dirujuk" },
  { value: "Pulang", label: "Pulang atau meninggal" },
];

interface Keadaan {
  ikon: LucideIcon;
  nada: string;
  teks: string;
}

function keadaan(kurang: readonly Syarat[], pindah: MutasiDTO | null): Keadaan {
  if (kurang.length > 0) {
    return { ikon: ListTodo, nada: "text-amber-900", teks: `Masih perlu dilengkapi: ${kurang.map(({ kunci }) => SEBUTAN_SYARAT[kunci].toLowerCase()).join(", ")}` };
  }
  if (pindah) return { ikon: Hourglass, nada: "text-emerald-900", teks: `Sudah lengkap. Menunggu ${pindah.ke.ruanganNama} menerima pasien` };
  return { ikon: CircleCheck, nada: "text-emerald-900", teks: "Sudah lengkap. Pilih ruangan dan bed tujuannya" };
}

export function KepalaKeluar({ tempat, kurang, pindah, cara, onCara }: {
  tempat: NonNullable<KeluarIntensifDTO["tempat"]>;
  kurang: readonly Syarat[];
  pindah: MutasiDTO | null;
  cara: CaraKeluar;
  onCara: (cara: CaraKeluar) => void;
}) {
  const { ikon: Ikon, nada, teks } = keadaan(kurang, pindah);
  return (
    <Card className={cn(KARTU, "p-4")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <IkonKelas kelas={tempat.jenis} className="size-8 rounded-lg [&>svg]:size-4" />
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-sm font-semibold">Keluar dari {LABEL_KELAS[tempat.jenis]}</h2>
          {cara === "Pindah"
            ? <p role="status" className={cn("mt-0.5 flex items-start gap-1.5 text-xs/relaxed", nada)}><Ikon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />{teks}</p>
            : <p className="mt-0.5 text-xs/relaxed text-slate-700">Rekonsiliasi dan lembar transfer tidak menahan pasien</p>}
        </div>
        {!pindah && <Segmen label="Cara keluar" value={cara} onChange={onCara} opsi={OPSI} />}
      </div>
    </Card>
  );
}
