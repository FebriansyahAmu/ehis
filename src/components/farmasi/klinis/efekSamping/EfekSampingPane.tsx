import { PaneKlinis } from "../PaneKlinis";
import { FormEfekSamping } from "./FormEfekSamping";
import { DRAF_EFEK } from "./isianEfek";
import { EfekSampingLama } from "./EfekSampingLama";
import { KartuEfekSamping } from "./KartuEfekSamping";

export function EfekSampingPane({ resepId }: { resepId: string }) {
  return (
    <PaneKlinis
      resepId={resepId}
      jenis="EfekSamping"
      judul="Efek samping obat"
      keterangan="Catat dugaan efek samping, nilai penyebabnya, lalu laporkan ke BPOM segera setelah diketahui. Masih bisa dicatat sesudah pasien pulang."
      tombol="Catat efek samping"
      kosong="Belum ada efek samping obat di kunjungan ini."
      tersimpan="Efek samping obat tersimpan"
      draf={DRAF_EFEK}
      form={(alat) => <FormEfekSamping {...alat} />}
      kartu={(catatan, alat) => <KartuEfekSamping key={catatan.id} catatan={catatan} alat={alat} />}
      tambahan={({ efekLama }) => <EfekSampingLama daftar={efekLama} />}
    />
  );
}
