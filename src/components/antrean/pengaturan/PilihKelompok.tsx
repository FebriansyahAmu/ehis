import { KelompokPasien } from "@/lib/schemas/antrean/nilai";
import { PilihBanyak } from "./PilihBanyak";

const OPSI = KelompokPasien.options.map((nilai) => ({ nilai, label: nilai }));

export function PilihKelompok({
  nilai,
  terkunci,
  onGanti,
}: {
  nilai: readonly KelompokPasien[];
  terkunci?: boolean;
  onGanti: (kelompok: KelompokPasien, pakai: boolean) => void;
}) {
  return (
    <PilihBanyak
      label="Pasien baru dari anjungan"
      opsi={OPSI}
      dipilih={nilai}
      terkunci={terkunci}
      onGanti={onGanti}
    />
  );
}
