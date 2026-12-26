import { PaneKlinis } from "../PaneKlinis";
import { FormPemantauan } from "./FormPemantauan";
import { DRAF_PEMANTAUAN } from "./isianPemantauan";
import { KartuPemantauan } from "./KartuPemantauan";

export function PemantauanPane({ resepId }: { resepId: string }) {
  return (
    <PaneKlinis
      resepId={resepId}
      jenis="Pemantauan"
      judul="Pemantauan terapi obat"
      keterangan="Pilih obat yang perlu dipantau, tentukan targetnya, lalu catat hasilnya. Rekomendasi ke dokter ikut tertulis di CPPT pasien."
      tombol="Mulai pemantauan"
      kosong="Belum ada obat yang dipantau di kunjungan ini."
      tersimpan="Pemantauan dimulai"
      draf={DRAF_PEMANTAUAN}
      form={(alat) => <FormPemantauan {...alat} />}
      kartu={(catatan, alat) => <KartuPemantauan key={catatan.id} resepId={resepId} catatan={catatan} alat={alat} />}
    />
  );
}
