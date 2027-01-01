import type { BarisOksigen, BarisRencana } from "@/lib/dal/intensif/rencanaPantauDal";
import { masaIntensif, type RiwayatRawat } from "@/lib/intensif/masuk";
import { oksigenPada, rencanaPada, sasaranPada } from "@/lib/intensif/rencana/berlaku";
import type { RentangSasaran, Sasaran } from "@/lib/intensif/rencana/sasaran";
import type { JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import { keRencana, keTargetOksigen, type Rencana } from "./barisRencana";

interface Bahan {
  rencana: readonly BarisRencana[];
  oksigen: readonly BarisOksigen[];
  rawat: RiwayatRawat;
  jenis: JenisIntensif | null;
}

export interface KeadaanRencana {
  semua: Rencana[];
  berlaku: Rencana | null;
  oksigen: RentangSasaran | null;
  sasaranPada: (waktu: Date) => Sasaran;
}

export function susunKeadaanRencana({ rencana, oksigen, rawat, jenis }: Bahan, kini: Date): KeadaanRencana {
  const bahan = { rencana: rencana.map(keRencana), masa: masaIntensif(rawat, jenis), oksigen: keTargetOksigen(oksigen) };
  return {
    semua: bahan.rencana,
    berlaku: rencanaPada(bahan.rencana, bahan.masa, kini),
    oksigen: oksigenPada(bahan.oksigen, kini),
    sasaranPada: (waktu) => sasaranPada(bahan, waktu),
  };
}
