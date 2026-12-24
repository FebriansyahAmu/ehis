import { MENUNGGU_FARMASI } from "@/lib/antrean/aturan/layanan";
import { arahanFarmasi, rincianFarmasi } from "@/lib/antrean/apm/tiket";
import type { TiketFarmasiDTO } from "@/lib/schemas/antrean/anjunganFarmasi";
import { LayarNomor, PosisiAntre } from "../LayarNomor";

export function TiketFarmasi({ tiket, onSelesai }: { tiket: TiketFarmasiDTO; onSelesai: () => void }) {
  const { nomor, status, diDepan, sudahAda } = tiket;
  return (
    <LayarNomor
      judul={sudahAda ? "Anda sudah punya nomor farmasi" : "Nomor farmasi Anda sudah terbit"}
      label="Nomor antrean farmasi"
      nomor={nomor}
      baru={!sudahAda}
      catatan={<PosisiAntre diDepan={MENUNGGU_FARMASI.includes(status) ? diDepan : null} />}
      rincian={rincianFarmasi(tiket)}
      arahan={arahanFarmasi(status)}
      onSelesai={onSelesai}
    />
  );
}
