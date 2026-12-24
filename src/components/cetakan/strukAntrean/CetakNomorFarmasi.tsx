import type { ComponentProps } from "react";
import { TombolCetakStruk } from "./TombolCetakStruk";
import { strukFarmasi, type DataStrukFarmasi } from "./isiStruk";

type Props = Omit<ComponentProps<typeof TombolCetakStruk>, "struk"> & DataStrukFarmasi;

export function CetakNomorFarmasi({ nomor, nama, noRm, poli, ...tombol }: Props) {
  return <TombolCetakStruk {...tombol} struk={strukFarmasi({ nomor, nama, noRm, poli })} />;
}
