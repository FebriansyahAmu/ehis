import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/intakeOutput/intakeOutputDal";
import type { MarEntryEntity } from "@/lib/dal/mar/marDal";
import type { Tx } from "@/lib/db/prisma";
import { dinasSaat } from "@/lib/services/shift/shiftService";
import type { MarEntryInput } from "@/lib/schemas/mar/mar";
import type { AturanShift } from "@/lib/shift/jamShift";

interface Perubahan {
  entri: Pick<MarEntryEntity, "id" | "kunjunganId" | "namaObat">;
  sebelumnya: Pick<MarEntryEntity, "cairan"> | null;
  isian: Pick<MarEntryInput, "volume" | "volumeTerbaca">;
  diberikanAt: Date | null;
  petugas: string;
  actor: Actor;
  aturan: AturanShift;
  kini: Date;
}

export async function sesuaikanCairanObat(
  { entri, sebelumnya, isian, diberikanAt, petugas, actor, aturan, kini }: Perubahan, tx: Tx,
  dal: Pick<typeof defaultDal, "batalkanEntry" | "createEntries"> = defaultDal,
): Promise<number | undefined> {
  const lama = sebelumnya?.cairan[0] ?? null;
  const volume = isian.volume === isian.volumeTerbaca ? lama?.volume : isian.volume;
  if (lama) {
    const cap = { deletedAt: kini, deletedOleh: petugas, deletedUserId: actor.userId, alasanHapus: "Catatan obatnya diubah di MAR" };
    await dal.batalkanEntry(lama.id, lama.kunjunganId, cap, tx);
  }
  if (volume === undefined || !diberikanAt) return undefined;
  const waktu = lama && lama.volume === volume && lama.waktu >= diberikanAt ? lama.waktu : diberikanAt;
  await dal.createEntries([{
    kunjunganId: entri.kunjunganId, tipe: "intake", kategori: "IV", subKategori: entri.namaObat, volume, waktu, shift: dinasSaat(aturan, waktu).shift,
    catatan: "", pencatat: petugas, marEntryId: entri.id, authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId,
  }], tx);
  return volume;
}
