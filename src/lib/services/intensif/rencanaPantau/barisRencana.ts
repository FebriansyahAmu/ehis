import type { BarisOksigen, BarisRencana } from "@/lib/dal/intensif/rencanaPantauDal";
import type { AksiRencana, TargetOksigen } from "@/lib/intensif/rencana/berlaku";
import type { RentangSasaran, Sasaran } from "@/lib/intensif/rencana/sasaran";
import type { RencanaPantauDTO } from "@/lib/schemas/intensif/rencanaPantau";
import { masaPemberian, targetSpo2 } from "@/lib/terapi/aturanTerapi";
import type { JenisCatatan } from "@/lib/terapi/katalogTerapi";

const rentang = (min: number | null, maks: number | null): RentangSasaran | null => (min === null && maks === null ? null : { min, maks });

export const keKolomSasaran = ({ map, rass, spo2, tidal, dorong }: Sasaran) => ({
  mapMin: map?.min ?? null,
  mapMaks: map?.maks ?? null,
  rassMin: rass?.min ?? null,
  rassMaks: rass?.maks ?? null,
  spo2Min: spo2?.min ?? null,
  spo2Maks: spo2?.maks ?? null,
  tidalMin: tidal?.min ?? null,
  tidalMaks: tidal?.maks ?? null,
  dorongMaks: dorong?.maks ?? null,
});

export const keRencana = (baris: BarisRencana) => ({
  ...baris,
  aksi: baris.aksi as AksiRencana,
  pada: baris.createdAt,
  sasaran: {
    map: rentang(baris.mapMin, baris.mapMaks),
    rass: rentang(baris.rassMin, baris.rassMaks),
    spo2: rentang(baris.spo2Min, baris.spo2Maks),
    tidal: rentang(baris.tidalMin, baris.tidalMaks),
    dorong: rentang(null, baris.dorongMaks),
  },
});

export type Rencana = ReturnType<typeof keRencana>;

export const keRencanaDTO = ({ id, aksi, jedaMenit, jedaPerawatMenit, sasaran, catatan, alasan, dokter, petugas, ruanganNama, pada }: Rencana): RencanaPantauDTO => ({
  id, aksi, jedaMenit, jedaPerawatMenit, sasaran, catatan, alasan, dokter, petugas, ruanganNama, pada: pada.toISOString(),
});

export const keTargetOksigen = (baris: readonly BarisOksigen[]): TargetOksigen[] =>
  baris.flatMap(({ instruksi, instruksiAt: sejakAt, berakhirAt: sampaiAt, catatan }) => {
    const target = targetSpo2(instruksi as Record<string, unknown>);
    const diberikan = masaPemberian(catatan.map(({ jenis, waktu }) => ({ jenis: jenis as JenisCatatan, waktu })));
    return target ? [{ sejakAt, sampaiAt, rentang: target, diberikan }] : [];
  });
