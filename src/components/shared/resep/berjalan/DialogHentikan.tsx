import { Info } from "lucide-react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import type { HentiObatInput } from "@/lib/schemas/resep/resep";
import { IsianHenti, useAlasanHenti } from "./IsianHenti";
import type { ObatPasien } from "./susunBerjalan";

export function DialogHentikan({ obat: { item, diserahkan }, onHentikan, onTutup }: {
  obat: ObatPasien;
  onHentikan: (isian: HentiObatInput) => Promise<void>;
  onTutup: () => void;
}) {
  const henti = useAlasanHenti();

  function simpan(): HasilSimpan {
    const hasil = henti.susun();
    return "galat" in hasil ? Promise.resolve(hasil.galat) : onHentikan(hasil.isi).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={`Hentikan ${item.namaObat}?`}
      deskripsi="Berlaku mulai sekarang. Untuk memberikannya lagi, buat resep baru."
      simpan="Hentikan obat"
      onSimpan={simpan}
    >
      <IsianHenti henti={henti} />
      <p className="flex items-start gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs/relaxed text-slate-800">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        {diserahkan
          ? "Farmasi sudah menyerahkan obat ini. Sisanya di ruangan perlu dikembalikan ke Farmasi."
          : "Farmasi belum menyerahkan obat ini, jadi tidak akan disiapkan dan tidak ditagihkan."}
      </p>
    </DialogIsian>
  );
}
