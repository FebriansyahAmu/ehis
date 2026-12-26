import { kenaliAlergen } from "@/lib/alergi/kenaliAlergen";
import * as defaultDal from "@/lib/dal/farmasi/klinisDal";
import { kausalitasTerakhir } from "@/lib/farmasi/klinis/aturan";
import { masihDicurigai } from "@/lib/farmasi/klinis/riwayatEfek";
import type { CatatanDTO, EfekSampingLamaDTO, EfekSampingObatDTO } from "@/lib/schemas/farmasi/klinis";
import { muatKamusObat } from "@/lib/services/alergi/kamusObat";
import { toCatatanDTO } from "./klinisDto";

type Catatan = CatatanDTO<"EfekSamping">;

export function makeRiwayatEfekService({ dal = defaultDal, muatKamus = muatKamusObat }: { dal?: Pick<typeof defaultDal, "listEfekPasien">; muatKamus?: typeof muatKamusObat } = {}) {
  async function kunjunganLain(patientId: string, kunjunganId: string): Promise<EfekSampingLamaDTO[]> {
    return (await dal.listEfekPasien(patientId))
      .filter((c) => c.kunjunganId !== kunjunganId)
      .map(({ kunjungan: { noKunjungan, unit, waktuKunjungan }, ...c }) => ({
        ...(toCatatanDTO(c, null) as Catatan),
        kunjungan: { noKunjungan, unit, waktu: waktuKunjungan.toISOString() },
      }));
  }

  async function obatDicurigai(patientId: string): Promise<EfekSampingObatDTO[]> {
    const dicurigai = (await dal.listEfekPasien(patientId))
      .map((c) => toCatatanDTO(c, null) as Catatan)
      .filter((c) => masihDicurigai(c.isi.alergi, kausalitasTerakhir(c)));
    if (dicurigai.length === 0) return [];
    const kamus = await muatKamus();
    return dicurigai.flatMap((c) => c.obat.map(({ nama }) => {
      const { zatAktif, namaZat } = kenaliAlergen(nama, [], kamus);
      return { id: c.id, obat: nama, zatAktif, namaZat, gejala: c.isi.gejala, serius: c.isi.serius.length > 0, waktu: c.isi.waktu };
    }));
  }

  return { kunjunganLain, obatDicurigai };
}

export const riwayatEfekService = makeRiwayatEfekService();
