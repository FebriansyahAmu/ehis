import type { CatatanEntity } from "@/lib/dal/farmasi/klinisDal";
import type { CatatanKlinisDTO } from "@/lib/schemas/farmasi/klinis";

export function toCatatanDTO(c: CatatanEntity, pembaca: string | null): CatatanKlinisDTO {
  return {
    id: c.id,
    jenis: c.jenis,
    obat: c.obat,
    isi: c.isi,
    oleh: c.oleh,
    milikSaya: c.authorUserId === pembaca,
    pada: c.createdAt.toISOString(),
    lanjutan: c.lanjutan.map((l) => ({
      id: l.id,
      waktu: l.waktu.toISOString(),
      oleh: l.oleh,
      milikSaya: l.authorUserId === pembaca,
      data: { jenis: l.jenis, waktu: l.waktu.toISOString(), ...(l.isi as object) },
    })),
  } as unknown as CatatanKlinisDTO;
}
