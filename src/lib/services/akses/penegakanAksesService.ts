import type { ModeAkses } from "@/lib/akses/darurat";
import type { Actor } from "@/lib/auth/actor";
import * as defaultDal from "@/lib/dal/akses/penegakanAksesDal";
import { Errors } from "@/lib/errors/appError";
import type { AturPenegakanInput, PenegakanDTO } from "@/lib/schemas/akses/akses";
import { resolveActorNama } from "@/lib/services/actorName";

type Baris = NonNullable<Awaited<ReturnType<typeof defaultDal.terakhir>>>;

const keDTO = (b: Baris | null): PenegakanDTO => ({
  mode: (b?.mode ?? "catat") as ModeAkses,
  alasan: b?.alasan ?? null,
  oleh: b?.olehNama ?? null,
  sejak: b?.dicatatAt.toISOString() ?? null,
});

export function makePenegakanAksesService(dal: Pick<typeof defaultDal, "terakhir" | "tambah"> = defaultDal, namaPetugas = resolveActorNama) {
  const kini = async (): Promise<PenegakanDTO> => keDTO(await dal.terakhir());

  async function atur({ mode, alasan }: AturPenegakanInput, actor: Actor): Promise<PenegakanDTO> {
    if (!actor.isSuperuser) throw Errors.forbidden("Pembatasan akses hanya bisa diubah administrator");
    const sekarang = await kini();
    if (sekarang.mode === mode) return sekarang;
    return keDTO(await dal.tambah({ mode, alasan, olehId: actor.userId, olehNama: await namaPetugas(actor) }));
  }

  return { kini, atur };
}

export const penegakanAksesService = makePenegakanAksesService();
