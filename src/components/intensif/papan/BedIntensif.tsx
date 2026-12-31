import { useMemo } from "react";
import { PanelBed } from "@/components/shared/bed/PanelBed";
import { PetaBed } from "@/components/shared/bed/PetaBed";
import type { KeadaanPeta } from "@/components/shared/bed/usePetaBed";
import { alamatRekam } from "@/lib/kunjungan/alamatRekam";
import { hitungBed, type HitunganBed } from "@/lib/ruangan/okupansi";
import type { PenghuniPeta, RuanganPeta } from "@/lib/ruangan/petaBed";
import type { BedIntensifDTO, RuanganIntensifDTO } from "@/lib/schemas/intensif/papan";
import { cn } from "@/lib/ui/utils";
import { DeretTanda, tandaPasien, TIDAK_TERCATAT } from "./TandaPasien";

function penghuniDari({ state, pasien, atasNama }: BedIntensifDTO): PenghuniPeta | null {
  if (pasien) {
    return {
      nama: pasien.nama,
      noRm: pasien.noRm,
      ket: `Hari ke-${pasien.hariKe}`,
      href: pasien.bisaDibuka ? alamatRekam("Intensif", pasien.kunjunganId) : null,
      tanda: <DeretTanda ringkas tanda={tandaPasien(pasien)} />,
    };
  }
  if (!atasNama) return null;
  return { nama: atasNama, noRm: null, ket: null, href: null, tanda: state === "occupied" && <DeretTanda ringkas tanda={[TIDAK_TERCATAT]} /> };
}

const susunPeta = (ruangan: readonly RuanganIntensifDTO[]): RuanganPeta[] =>
  ruangan.map(({ id, nama, jenis, bed }) => ({
    id,
    nama,
    kode: null,
    kelas: jenis,
    kelompok: id,
    bed: bed.map((b) => ({ id: b.id, kode: b.kode, nama: b.nama, state: b.state, penghuni: penghuniDari(b) })),
  }));

export function PanelBedIntensif({ ruangan, hitungan, onBuka }: {
  ruangan: readonly RuanganIntensifDTO[];
  hitungan: HitunganBed;
  onBuka: (ruanganId: string) => void;
}) {
  return (
    <PanelBed
      judul="Tempat tidur"
      ket={`${hitungan.total} tempat tidur di ${ruangan.length} ruangan intensif`}
      kosong="Belum ada bed di ruangan intensif. Tambahkan di master Unit & Ruangan."
      hitungan={hitungan}
      kelompok={ruangan.map(({ id, nama, jenis, bed }) => ({ kunci: id, label: nama, kelas: jenis, hitungan: hitungBed(bed) }))}
      onBuka={onBuka}
    />
  );
}

export function PetaBedIntensif({ ruangan, hitungan: { occupied, active, available }, peta, onOpenChange }: {
  ruangan: readonly RuanganIntensifDTO[];
  hitungan: HitunganBed;
  peta: KeadaanPeta;
  onOpenChange: (buka: boolean) => void;
}) {
  const isi = useMemo(() => susunPeta(ruangan), [ruangan]);
  return (
    <PetaBed
      aksen="teal"
      judul="Peta tempat tidur intensif"
      keterangan="Bed di semua ruangan intensif dan pasien yang menempatinya. Pilih nama pasien untuk membuka rekam medisnya."
      lencana={active > 0 && (
        <span className={cn("hidden shrink-0 rounded-md px-2 py-1 text-xs font-medium tabular-nums sm:inline-flex", available > 0 ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800")}>
          {occupied} dari {active} terisi
        </span>
      )}
      labelKelompok="Saring ruangan"
      semuaKelompok="Semua ruangan"
      kelompok={ruangan.map(({ id, nama }) => ({ value: id, label: nama }))}
      ruangan={isi}
      peta={peta}
      onOpenChange={onOpenChange}
    />
  );
}
