import { PaneKlinis } from "../PaneKlinis";
import { FormMasalah } from "./FormMasalah";
import { DRAF_MASALAH } from "./isianMasalah";
import { KartuMasalah } from "./KartuMasalah";

export function MasalahPane({ resepId }: { resepId: string }) {
  return (
    <PaneKlinis
      resepId={resepId}
      jenis="Masalah"
      judul="Masalah terkait obat"
      keterangan="Catat masalahnya, rekomendasi ke dokter, dan jawabannya. Rekomendasi otomatis tertulis di CPPT pasien."
      tombol="Catat masalah"
      kosong="Belum ada masalah terkait obat di kunjungan ini."
      tersimpan="Masalah tersimpan dan tertulis di CPPT"
      draf={DRAF_MASALAH}
      form={(alat) => <FormMasalah {...alat} />}
      kartu={(catatan, alat) => <KartuMasalah key={catatan.id} catatan={catatan} alat={alat} />}
    />
  );
}
