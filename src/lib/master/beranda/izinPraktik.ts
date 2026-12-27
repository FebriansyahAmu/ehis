export const HARI_SEGERA = 90;
const MAKS_PERLU_DIURUS = 3;
const SEHARI_MS = 86_400_000;

export interface DokterBerizin {
  id: string;
  nama: string;
  spesialis: string;
  noSip: string | null;
  berlakuHingga: string | null;
}

export interface SipPerluDiurus {
  id: string;
  nama: string;
  spesialis: string;
  berlakuHingga: string;
  sisaHari: number;
}

export interface IzinPraktik {
  lewat: number;
  segera: number;
  berlaku: number;
  belumDiisi: number;
  perluDiurus: SipPerluDiurus[];
}

const selisihHari = (tanggal: string, hariIni: string): number =>
  Math.round((Date.parse(tanggal) - Date.parse(hariIni)) / SEHARI_MS);

export function ringkasIzinPraktik(dokter: readonly DokterBerizin[], hariIni: string): IzinPraktik {
  const bertanggal = dokter.flatMap(({ noSip, berlakuHingga, ...d }) =>
    noSip?.trim() && berlakuHingga ? [{ ...d, berlakuHingga, sisaHari: selisihHari(berlakuHingga, hariIni) }] : [],
  );
  const perlu = bertanggal.filter(({ sisaHari }) => sisaHari <= HARI_SEGERA).sort((a, b) => a.sisaHari - b.sisaHari);
  const lewat = perlu.filter(({ sisaHari }) => sisaHari < 0).length;
  return {
    lewat,
    segera: perlu.length - lewat,
    berlaku: bertanggal.length - perlu.length,
    belumDiisi: dokter.length - bertanggal.length,
    perluDiurus: perlu.slice(0, MAKS_PERLU_DIURUS),
  };
}
