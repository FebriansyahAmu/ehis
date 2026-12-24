import { awalHari } from "@/lib/antrean/aturan/tanggal";
import type { WorklistQuery } from "@/lib/schemas/kunjungan";
import { rsEndOfDay, rsStartOfDay } from "@/lib/time/rsTime";
import { akhirHari } from "./jadwalKunjungan";

export interface PeriodeWorklist {
  dari?: Date;
  sampai?: Date;
  ditutupSejak?: Date;
  sudahDariAdmisi?: boolean;
  terlamaDulu?: boolean;
}

type Saringan = Pick<WorklistQuery, "hari" | "patientId" | "dari" | "sampai">;

export function periodeWorklist({ hari, patientId, dari, sampai }: Saringan, kini: Date): PeriodeWorklist {
  if (hari === "ini") {
    const awal = awalHari(kini);
    return { dari: awal, sampai: akhirHari(kini), ditutupSejak: awal, sudahDariAdmisi: true };
  }
  if (hari === "sebelumnya") return { sampai: new Date(awalHari(kini).getTime() - 1), terlamaDulu: true };
  if (!patientId && !dari && !sampai) return { sampai: akhirHari(kini), sudahDariAdmisi: true };
  return {
    dari: (dari && rsStartOfDay(dari)) || undefined,
    sampai: (sampai && rsEndOfDay(sampai)) || undefined,
  };
}
