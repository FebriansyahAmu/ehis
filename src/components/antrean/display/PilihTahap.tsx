"use client";

import { Segmen } from "@/components/shared/landing/Segmen";
import type { TahapTampil } from "@/lib/antrean/display/panggilan";
import { Pilihan } from "./aturUi";

const OPSI: { value: TahapTampil; label: string }[] = [
  { value: "Admisi", label: "Pendaftaran" },
  { value: "Poli", label: "Poliklinik" },
  { value: "Farmasi", label: "Farmasi" },
  { value: "Semua", label: "Semua" },
];

export function PilihTahap({ tahap, onUbah }: { tahap: TahapTampil; onUbah: (tahap: TahapTampil) => void }) {
  return (
    <Pilihan
      label="Panggilan yang tampil"
      ket="Layar ini hanya menampilkan nomor. Untuk nama pasien, pakai Display poliklinik atau Display farmasi."
    >
      <Segmen label="Panggilan yang tampil" value={tahap} onChange={onUbah} opsi={OPSI} />
    </Pilihan>
  );
}
