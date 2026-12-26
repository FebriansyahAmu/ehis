import { useState } from "react";
import { Info } from "lucide-react";
import { PilihAlasan, type Alasan } from "@/components/shared/alasan/PilihAlasan";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { ALASAN_HENTI, LABEL_HENTI, type AlasanHenti } from "@/lib/resep/henti";
import type { HentiObatInput } from "@/lib/schemas/resep/resep";
import type { ObatPasien } from "./susunBerjalan";

const DAFTAR = ALASAN_HENTI.map((a) => LABEL_HENTI[a]);
const alasanDari = (label: string): AlasanHenti | undefined => ALASAN_HENTI.find((a) => LABEL_HENTI[a] === label);

export function DialogHentikan({ obat: { item, diserahkan }, onHentikan, onTutup }: {
  obat: ObatPasien;
  onHentikan: (isian: HentiObatInput) => Promise<void>;
  onTutup: () => void;
}) {
  const [nilai, setNilai] = useState<Alasan>({ pilihan: "", catatan: "" });
  const alasan = alasanDari(nilai.pilihan);
  const catatan = nilai.catatan.trim() || undefined;

  function simpan(): HasilSimpan {
    if (!alasan) return Promise.resolve("Pilih alasan penghentiannya");
    if (alasan === "Lainnya" && !catatan) return Promise.resolve("Tulis alasan penghentiannya di catatan");
    return onHentikan({ alasan, catatan }).then(() => null, pesanGalat);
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
      <PilihAlasan
        daftar={DAFTAR}
        nilai={nilai}
        onUbah={setNilai}
        contoh="Contoh: kreatinin naik menjadi 2,4"
        tercatatDi="Tampil di MAR dan di Farmasi"
        catatanWajib={alasan === "Lainnya"}
      />
      <p className="flex items-start gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs/relaxed text-slate-800">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        <span>
          {diserahkan
            ? "Farmasi sudah menyerahkan obat ini. Sisanya di ruangan perlu dikembalikan ke Farmasi."
            : "Farmasi belum menyerahkan obat ini, jadi tidak akan disiapkan dan tidak ditagihkan."}
          {alasan === "Alergi" && " Catat juga alerginya di Asesmen Medis, supaya diperiksa saat obat diresepkan lagi."}
        </span>
      </p>
    </DialogIsian>
  );
}
