import { PilihanBanyak } from "@/components/shared/PilihanBanyak";
import type { FarmasiKlinisDTO } from "@/lib/schemas/farmasi/klinis";

export function PilihObat({ judul, obat, nilai, onUbah, galat, ket }: {
  judul: string;
  obat: FarmasiKlinisDTO["obat"];
  nilai: readonly string[];
  onUbah: (nilai: string[]) => void;
  galat?: string;
  ket?: string;
}) {
  return (
    <PilihanBanyak
      judul={judul}
      opsi={obat.map(({ resepItemId, nama }) => ({ nilai: resepItemId, label: nama }))}
      nilai={nilai}
      onUbah={onUbah}
      galat={galat}
      ket={obat.length === 0 ? "Belum ada obat di resep kunjungan ini." : ket}
      kolom="grid-cols-1 @md:grid-cols-2"
    />
  );
}
