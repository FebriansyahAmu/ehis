import { useMemo } from "react";
import { NADA_KELAS, URUTAN_KELAS } from "@/components/shared/bed/nadaBed";
import { PetaBed } from "@/components/shared/bed/PetaBed";
import type { KeadaanPeta } from "@/components/shared/bed/usePetaBed";
import { alamatRekam } from "@/lib/kunjungan/alamatRekam";
import { hitungBed } from "@/lib/ruangan/okupansi";
import type { PenghuniPeta, RuanganPeta } from "@/lib/ruangan/petaBed";
import { cn } from "@/lib/ui/utils";
import { borTone, fmtTgl, type BedItem } from "./riLandingShared";

const tanpaTahun = (iso: string): string => fmtTgl(iso).replace(/ \d{4}$/, "");

function penghuniDari({ state, alloc }: BedItem, pasienRi: ReadonlySet<string>): PenghuniPeta | null {
  if (!alloc || (state !== "occupied" && state !== "reserved")) return null;
  const sejak = state === "reserved" ? alloc.reservedAt : alloc.occupiedAt ?? alloc.reservedAt;
  return {
    nama: alloc.pasienNama ?? "Pasien",
    noRm: alloc.pasienNoRm ?? null,
    ket: sejak ? tanpaTahun(sejak) : null,
    href: state === "occupied" && pasienRi.has(alloc.kunjunganId) ? alamatRekam("RawatInap", alloc.kunjunganId) : null,
  };
}

function susunPeta(items: readonly BedItem[], pasienRi: ReadonlySet<string>): RuanganPeta[] {
  return [...Map.groupBy(items, ({ room }) => room)]
    .map(([room, isi]) => ({
      id: room.id,
      nama: room.name,
      kode: room.kode,
      kelas: isi[0].kelas,
      kelompok: isi[0].kelas,
      bed: isi.map((it) => ({ id: it.bed.id, kode: it.bed.kode, nama: it.bed.name, state: it.state, penghuni: penghuniDari(it, pasienRi) })),
    }))
    .sort((a, b) => URUTAN_KELAS.indexOf(a.kelas) - URUTAN_KELAS.indexOf(b.kelas) || a.nama.localeCompare(b.nama, "id"));
}

export function RIBedMapModal({ items, peta, onOpenChange, pasienRi }: {
  items: BedItem[];
  peta: KeadaanPeta;
  onOpenChange: (buka: boolean) => void;
  pasienRi: ReadonlySet<string>;
}) {
  const ruangan = useMemo(() => susunPeta(items, pasienRi), [items, pasienRi]);
  const hadir = new Set(ruangan.map(({ kelas }) => kelas));
  const { bor } = hitungBed(items);
  const tone = borTone(bor);
  return (
    <PetaBed
      aksen="emerald"
      judul="Peta tempat tidur rawat inap"
      keterangan="Okupansi seluruh bangsal dari master tempat tidur. Hanya untuk dilihat, reservasi lewat admisi."
      lencana={
        <span className={cn("hidden shrink-0 items-center rounded-md px-2 py-1 text-xs font-medium tabular-nums sm:inline-flex", tone.badge)}>
          BOR {bor}% · {tone.label}
        </span>
      }
      labelKelompok="Saring kelas"
      semuaKelompok="Semua kelas"
      kelompok={URUTAN_KELAS.filter((k) => hadir.has(k)).map((k) => ({ value: k, label: NADA_KELAS[k].label, dot: NADA_KELAS[k].dot }))}
      ruangan={ruangan}
      peta={peta}
      onOpenChange={onOpenChange}
    />
  );
}
