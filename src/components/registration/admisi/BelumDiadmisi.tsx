import { BedDouble } from "lucide-react";
import { DaftarKunjungan, PanelTindakLanjut } from "@/components/registration/beranda/DaftarTindakLanjut";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { listBelumDiadmisi, type KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { LABEL_AREA } from "@/lib/kunjungan/areaRawat";
import { waktuSingkat } from "@/lib/time/localTime";

const JEDA_MS = 5 * 60_000;

const rincian = ({ areaRawat, ruanganNama, waktuKunjungan }: KunjunganListItemDTO) => [
  ruanganNama ?? LABEL_AREA[areaRawat],
  `Masuk IGD ${waktuSingkat(waktuKunjungan)}`,
];

export function BelumDiadmisi() {
  const { data, galat, muat, segarkan } = useMuat(listBelumDiadmisi);
  useBerkala(segarkan, JEDA_MS);

  if (!data) {
    return galat && <GalatSederhana judul="Daftar pasien belum diadmisi belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />;
  }
  if (data.length === 0) return null;
  return (
    <PanelTindakLanjut
      ikon={<BedDouble />}
      judul={`${data.length} pasien IGD sudah di ruang rawat, belum diadmisi`}
      ket="Ingatkan dokter IGD untuk menekan Selesaikan dengan pilihan Rawat inap. Sesudah SPRI-nya terbit, pasien muncul di daftar bawah dan bisa didaftarkan."
    >
      <DaftarKunjungan daftar={data} rincian={rincian} />
    </PanelTindakLanjut>
  );
}
