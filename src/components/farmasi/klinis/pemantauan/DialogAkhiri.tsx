import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { BATAS_KLINIS } from "@/lib/schemas/farmasi/klinis";
import type { AlatKartu } from "../KartuKlinis";

export function DialogAkhiri({ obat, onLanjut, onTutup }: { obat: string; onLanjut: AlatKartu["onLanjut"]; onTutup: () => void }) {
  return (
    <DialogAlasan
      judul="Akhiri pemantauan ini?"
      deskripsi={`${obat}. Hasil yang sudah dicatat tetap tersimpan.`}
      simpan="Akhiri pemantauan"
      maks={BATAS_KLINIS.alasan}
      onKirim={(catatan) => onLanjut({ jenis: "Selesai", waktu: new Date().toISOString(), catatan })}
      onTutup={onTutup}
    />
  );
}
