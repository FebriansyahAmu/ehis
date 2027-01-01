import type { ReactNode } from "react";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import type { UkuranBerbatas } from "@/lib/vital/batas";
import { galatSatuUkuran, jarangTerjadi } from "./isianVital";
import { MedanAngka } from "./MedanAngka";
import type { PropsIsianVital } from "./propsIsian";

const BERDESIMAL: readonly UkuranBerbatas[] = ["suhu", "beratBadan", "tinggiBadan"];

interface Props extends Pick<PropsIsianVital, "id" | "isian" | "kelompok" | "galat" | "onUbah"> {
  ukuran: UkuranBerbatas;
  label: string;
  satuan: string;
  ket?: string;
  aksi?: ReactNode;
}

export function IsianAngka({ id, isian, kelompok, galat, onUbah, ukuran, label, satuan, ket, aksi }: Props) {
  return (
    <MedanAngka
      kunci={kunciMedan(id, ukuran)}
      label={label}
      satuan={satuan}
      nilai={isian[ukuran]}
      papanKetik={BERDESIMAL.includes(ukuran) ? "decimal" : "numeric"}
      galat={galat[ukuran]}
      galatLangsung={galatSatuUkuran(isian, ukuran, kelompok)}
      jarang={jarangTerjadi(isian, ukuran, kelompok)}
      ket={ket}
      aksi={aksi}
      onUbah={(nilai) => onUbah({ [ukuran]: nilai })}
    />
  );
}
