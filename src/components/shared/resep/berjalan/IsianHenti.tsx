import { useState } from "react";
import { PilihAlasan, type Alasan } from "@/components/shared/alasan/PilihAlasan";
import { ALASAN_HENTI, LABEL_HENTI } from "@/lib/resep/henti";
import type { HentiObatInput } from "@/lib/schemas/resep/resep";

const DAFTAR = ALASAN_HENTI.map((a) => LABEL_HENTI[a]);

export function useAlasanHenti() {
  const [nilai, setNilai] = useState<Alasan>({ pilihan: "", catatan: "" });
  const alasan = ALASAN_HENTI.find((a) => LABEL_HENTI[a] === nilai.pilihan);
  const catatan = nilai.catatan.trim() || undefined;

  function susun(): { isi: HentiObatInput } | { galat: string } {
    if (!alasan) return { galat: "Pilih alasan penghentiannya" };
    if (alasan === "Lainnya" && !catatan) return { galat: "Tulis alasan penghentiannya di catatan" };
    return { isi: { alasan, catatan } };
  }

  return { nilai, setNilai, alasan, susun };
}

export function IsianHenti({ henti: { nilai, setNilai, alasan } }: { henti: ReturnType<typeof useAlasanHenti> }) {
  return (
    <>
      <PilihAlasan
        daftar={DAFTAR}
        nilai={nilai}
        onUbah={setNilai}
        contoh="Contoh: kreatinin naik menjadi 2,4"
        tercatatDi="Tampil di MAR dan di Farmasi"
        catatanWajib={alasan === "Lainnya"}
      />
      {alasan === "Alergi" && (
        <p className="text-xs/relaxed text-slate-800">Catat juga alerginya di Asesmen Medis, supaya diperiksa saat obat diresepkan lagi.</p>
      )}
    </>
  );
}
