import type { ComponentProps } from "react";
import { TombolCetakStruk } from "./TombolCetakStruk";

interface Props extends Omit<ComponentProps<typeof TombolCetakStruk>, "struk"> {
  nomor: string;
  pasien: string;
  noRm: string;
  poli: string;
}

export function CetakNomorFarmasi({ nomor, pasien, noRm, poli, ...tombol }: Props) {
  return (
    <TombolCetakStruk
      {...tombol}
      struk={{
        label: "Nomor antrean farmasi",
        nomor,
        rincian: [
          ["Nama", pasien],
          ["No. RM", noRm],
          ["Poliklinik", poli],
        ],
        tujuan: "Silakan menunggu di farmasi",
      }}
    />
  );
}
