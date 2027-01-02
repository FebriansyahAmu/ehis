import * as cairanDal from "@/lib/dal/intakeOutput/intakeOutputDal";
import * as terapiMasukDal from "@/lib/dal/intensif/terapiMasukDal";
import * as observationDal from "@/lib/dal/observationDal";
import type { CairanLembarDTO } from "@/lib/schemas/intensif/cairan";
import { keEntriCairan, keIwlManual, kePengukuran, keTargetCairan } from "@/lib/services/intakeOutput/barisCairan";
import { obatTanpaVolume } from "@/lib/services/mar/obatInfus";
import type { AturanShift } from "@/lib/shift/jamShift";
import { rsJamDinding } from "@/lib/time/rsTime";
import { susunCairan, type BahanCairan } from "./susunCairan";

const SEHARI_MS = 24 * 3_600_000;

interface Rawat {
  kunjunganId: string;
  kunjunganIds: readonly string[];
  mulaiAt: Date;
  selesaiAt: Date | null;
  aturan: AturanShift;
}

type Lembar = Pick<BahanCairan, "tanggal" | "rentang" | "kini" | "tandaiKurang">;

export async function muatCairan(
  { kunjunganId, kunjunganIds, mulaiAt, selesaiAt, aturan }: Rawat, { tanggal, rentang, kini, tandaiKurang }: Lembar,
): Promise<Omit<CairanLembarDTO, "bolehTarget">> {
  const sampai = selesaiAt && selesaiAt < kini ? selesaiAt : kini;
  const sehariSebelumnya = new Date(rentang.mulaiAt.getTime() - SEHARI_MS);
  const [entri, target, iwl, ukuran, terapi, obat] = await Promise.all([
    cairanDal.listEntries(kunjunganIds, { gte: sehariSebelumnya, lt: rentang.akhirAt }),
    cairanDal.latestTarget(kunjunganIds, rentang.akhirAt),
    cairanDal.listIwl(kunjunganIds),
    observationDal.suhuDanBeratPada(kunjunganIds, rentang.akhirAt),
    terapiMasukDal.listTerapiMasuk(kunjunganIds, { mulai: rentang.mulaiAt, akhir: rentang.akhirAt }),
    obatTanpaVolume(kunjunganIds, rentang),
  ]);
  const sumber = {
    entri: entri.map(keEntriCairan(aturan, kunjunganId)),
    pengukuran: ukuran.map(kePengukuran(aturan)),
    iwlManual: iwl.map(keIwlManual),
    aturan,
    masa: { mulai: rsJamDinding(mulaiAt), akhir: selesaiAt && rsJamDinding(selesaiAt) },
    kini: rsJamDinding(kini),
  };
  return { ...susunCairan({ sumber, tanggal, rentang, kini: sampai, terapi, obat: obat.map(({ nama }) => nama), tandaiKurang }), target: target && keTargetCairan(target) };
}
