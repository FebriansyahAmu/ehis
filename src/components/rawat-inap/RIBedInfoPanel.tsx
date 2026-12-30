import { useMemo } from "react";
import { NADA_KELAS, URUTAN_KELAS } from "@/components/shared/bed/nadaBed";
import { PanelBed, type KelompokBed } from "@/components/shared/bed/PanelBed";
import { hitungBed } from "@/lib/ruangan/okupansi";
import type { BedItem } from "./riLandingShared";

function perKelas(items: readonly BedItem[]): KelompokBed[] {
  const kelompok = Map.groupBy(items, ({ kelas }) => kelas);
  return URUTAN_KELAS.flatMap((kelas) => {
    const bed = kelompok.get(kelas);
    return bed ? [{ kunci: kelas, label: NADA_KELAS[kelas].label, kelas, hitungan: hitungBed(bed) }] : [];
  });
}

export function RIBedInfoPanel({ items, jumlahBangsal, onBukaPeta }: {
  items: BedItem[];
  jumlahBangsal: number;
  onBukaPeta: (kelas: string) => void;
}) {
  const hitungan = useMemo(() => hitungBed(items), [items]);
  const kelompok = useMemo(() => perKelas(items), [items]);
  return (
    <PanelBed
      judul="Tempat tidur"
      ket={`${hitungan.total} tempat tidur di ${jumlahBangsal} bangsal`}
      kosong="Belum ada tempat tidur rawat inap di master Unit & Ruangan."
      hitungan={hitungan}
      kelompok={kelompok}
      onBuka={onBukaPeta}
    />
  );
}
