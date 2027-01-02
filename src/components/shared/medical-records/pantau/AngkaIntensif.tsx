import type { ReactNode } from "react";
import { BATAS_PANTAU, type AngkaPantau } from "@/lib/intensif/pantau/nilai";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { MedanAngka } from "../ttv/MedanAngka";
import type { PropsIsian } from "../ttv/propsIsian";
import { galatAngka, type IsianPantau } from "./isianPantau";

export function AngkaIntensif({ ukuran, satuan, papanKetik, ket, aksi, props: { id, isian, galat, onUbah } }: {
  ukuran: AngkaPantau;
  satuan: string;
  papanKetik?: "text";
  ket?: string;
  aksi?: ReactNode;
  props: PropsIsian<IsianPantau>;
}) {
  return (
    <MedanAngka
      kunci={kunciMedan(id, ukuran)}
      label={BATAS_PANTAU[ukuran].nama}
      satuan={satuan}
      papanKetik={papanKetik ?? (BATAS_PANTAU[ukuran].satuKoma ? "decimal" : undefined)}
      nilai={isian[ukuran]}
      galat={galat[ukuran]}
      galatLangsung={galatAngka(isian, ukuran)}
      ket={ket}
      aksi={aksi}
      onUbah={(nilai) => onUbah({ [ukuran]: nilai, ...(ukuran === "fio2" && { fio2Perkiraan: false }) })}
    />
  );
}
