import type { Tx } from "@/lib/db/prisma";
import * as rsProfilDal from "@/lib/dal/master/rsProfilDal";
import { aturanDari, dinasPada, type AturanShift, type Dinas } from "@/lib/shift/jamShift";
import { rsJamDinding } from "@/lib/time/rsTime";

export const muatAturanShift = async (tx?: Tx): Promise<AturanShift> => aturanDari(await rsProfilDal.jamShift(tx));

export const dinasSaat = (aturan: AturanShift, waktu: Date): Dinas => dinasPada(aturan, rsJamDinding(waktu));
