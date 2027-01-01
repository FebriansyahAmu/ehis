import type { RawatInapPatientDetail } from "@/lib/data";
import type { IntakeOutputDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { ATURAN_BAWAAN, dinasPada } from "@/lib/shift/jamShift";
import { toLocalInputValue } from "@/lib/time/localTime";

type PasienContoh = Pick<RawatInapPatientDetail, "intakeOutput" | "vitalSigns" | "admitDate">;

export function contohCairan({ intakeOutput, vitalSigns, admitDate }: PasienContoh): IntakeOutputDTO | undefined {
  if (!intakeOutput) return undefined;
  const { entries, targetDPJP: target } = intakeOutput;
  return {
    entries: entries.map(({ id, tanggal, waktu, tipe, kategori, subKategori = "", volume, catatan = "" }) => ({
      id, tipe, kategori, subKategori, volume, catatan, waktu, ...dinasPada(ATURAN_BAWAAN, `${tanggal}T${waktu}`),
      pada: `${tanggal}T${waktu}`, pencatat: "", lain: false, batal: null,
    })),
    target: target ? {
      restriksiIntake: target.restriksiIntake ?? null, targetBalance: target.targetBalance ?? null, catatan: target.catatan ?? "",
      updatedBy: target.updatedBy ?? "", updatedAt: target.updatedAt ?? "",
    } : null,
    bolehTarget: false,
    pengukuran: [{ tanggal: "", beratBadan: vitalSigns?.beratBadan ?? null, suhu: vitalSigns?.suhu ?? null }],
    iwlManual: [],
    aturanShift: ATURAN_BAWAAN,
    masa: { mulai: toLocalInputValue(admitDate), akhir: null },
  };
}
