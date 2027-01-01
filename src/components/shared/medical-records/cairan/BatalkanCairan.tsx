import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { batalkanCairan } from "@/lib/api/intakeOutput/intakeOutput";
import { BATAS_CAIRAN, type IOEntryDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { toast } from "@/lib/ui/toastStore";
import { labelKategori, mL } from "./katalogCairan";

export function BatalkanCairan({ kunjunganId, entri, onTutup }: { kunjunganId: string; entri: IOEntryDTO; onTutup: () => void }) {
  const sebutan = `${labelKategori(entri.tipe, entri.kategori)} ${mL(entri.volume)}, pukul ${entri.waktu}`;
  return (
    <DialogAlasan
      judul="Batalkan catatan cairan ini?"
      deskripsi={`${sebutan}, dicatat ${entri.pencatat}. Catatannya tetap terlihat dengan tanda batal, tetapi tidak dihitung lagi.`}
      simpan="Batalkan catatan"
      maks={BATAS_CAIRAN.alasan}
      onKirim={async (alasan) => {
        await batalkanCairan(kunjunganId, entri.id, { alasan });
        toast.success("Catatan cairan dibatalkan", sebutan);
      }}
      onTutup={onTutup}
    />
  );
}
