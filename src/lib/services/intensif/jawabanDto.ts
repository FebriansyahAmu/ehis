import type { BarisJawaban } from "@/lib/dal/intensif/penilaianIntensifDal";
import type { Jawaban } from "@/lib/intensif/jawaban";
import type { JawabanIntensifDTO } from "@/lib/schemas/intensif/jawaban";

export const jawabanUntuk = <T extends Pick<BarisJawaban, "kunjunganId" | "mutasiId">>(
  terbaruDulu: readonly T[], { kunjunganId, mutasiId }: { kunjunganId: string; mutasiId: string | null },
): T | null => terbaruDulu.find((j) => j.kunjunganId === kunjunganId && j.mutasiId === mutasiId) ?? null;

type IsiJawaban = Pick<BarisJawaban, "id" | "jawaban" | "alasan" | "penilai" | "dokter" | "disetujuiAt" | "createdAt">;

export const keJawabanDTO = (j: IsiJawaban | null): JawabanIntensifDTO | null => j && {
  id: j.id,
  jawaban: j.jawaban as Jawaban,
  alasan: j.alasan,
  penilai: j.penilai,
  dokter: j.dokter,
  disetujuiAt: j.disetujuiAt?.toISOString() ?? null,
  dijawabAt: j.createdAt.toISOString(),
};
