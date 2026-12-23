import { useId, useState } from "react";
import {
  periksaSesi,
  rapikanJam,
  URUTAN_ISIAN,
  type GalatSesi,
  type IsianSesi,
  type KunciSesi,
} from "@/lib/master/jadwalDokter/isianSesi";

export function useIsianSesi(awal: IsianSesi) {
  const id = useId();
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<GalatSesi>({});
  const [diumumkan, setDiumumkan] = useState("");
  const idMedan = (kunci: KunciSesi) => `${id}-${kunci}`;

  function ubah<K extends KunciSesi>(kunci: K, nilai: IsianSesi[K]) {
    setIsian((lama) => ({ ...lama, [kunci]: nilai }));
    setGalat((lama) => ({ ...lama, [kunci]: undefined }));
  }

  function selesaiJam(kunci: "jamMulai" | "jamSelesai") {
    if (isian[kunci].trim() === "") return;
    const rapi = { ...isian, [kunci]: rapikanJam(isian[kunci]) ?? isian[kunci] };
    const pesan = periksaSesi(rapi)[kunci];
    setIsian(rapi);
    setGalat((lama) => ({ ...lama, [kunci]: pesan }));
    setDiumumkan(pesan ?? "");
  }

  function periksa(): boolean {
    const hasil = periksaSesi(isian);
    const pertama = URUTAN_ISIAN.find((kunci) => hasil[kunci]);
    setGalat(hasil);
    if (pertama) document.getElementById(idMedan(pertama))?.focus();
    return pertama === undefined;
  }

  return { isian, galat, diumumkan, idMedan, ubah, selesaiJam, periksa };
}

export type FormSesi = ReturnType<typeof useIsianSesi>;
