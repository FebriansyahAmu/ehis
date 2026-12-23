import { sedangDiLoket } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { LoketDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { penunggu } from "./menunggu";

export interface LoketHariIni extends Pick<LoketDTO, "id" | "nama" | "huruf" | "terimaNomor"> {
  sesi: SesiLoketDTO | null;
  melayani: AntreanDTO | null;
  menunggu: number;
  terlama: number | null;
}

export interface PosHariIni extends Pick<PosDTO, "id" | "nama"> {
  loket: LoketHariIni[];
}

export interface RingkasanLoket {
  pos: PosHariIni[];
  tanpaLoket: number;
}

export function loketHariIni(
  daftar: readonly AntreanDTO[],
  pos: readonly PosDTO[],
  sesi: readonly SesiLoketDTO[],
  sekarang: number,
): RingkasanLoket {
  const menunggu = penunggu(daftar, sekarang).filter((p) => p.titik === "loket");

  const keadaan = ({ id, nama, huruf, terimaNomor }: LoketDTO): LoketHariIni => {
    const antre = menunggu.filter((p) => p.antrean.loket?.id === id);
    const buka = sesi.find((s) => s.loket.id === id) ?? null;
    return {
      id,
      nama,
      huruf,
      terimaNomor,
      sesi: buka,
      melayani: buka && sedangDiLoket(daftar, buka),
      menunggu: antre.length,
      terlama: antre[0]?.menit ?? null,
    };
  };

  return {
    pos: pos.filter((p) => p.loket.length > 0).map(({ id, nama, loket }) => ({ id, nama, loket: loket.map(keadaan) })),
    tanpaLoket: menunggu.filter((p) => p.antrean.loket === null).length,
  };
}
