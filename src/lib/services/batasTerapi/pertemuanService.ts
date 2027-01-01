import type { Actor } from "@/lib/auth/actor";
import * as dal from "@/lib/dal/batasTerapi/pertemuanDal";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import type { HapusPertemuanInput, PertemuanDTO, PertemuanInput } from "@/lib/schemas/batasTerapi/pertemuan";
import { resolveActorNama } from "@/lib/services/actorName";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "@/lib/services/kiriman/simpanKiriman";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { muatPerawatan, pastikanDirawat } from "./statusBerlaku";

const keDTO = (b: dal.BarisPertemuan, { userId }: Actor): PertemuanDTO => ({
  id: b.id,
  waktu: b.waktu.toISOString(),
  peserta: b.peserta,
  informasi: b.informasi,
  pertanyaan: b.pertanyaan,
  keputusan: b.keputusan,
  berikutnyaAt: b.berikutnyaAt?.toISOString() ?? null,
  oleh: b.oleh,
  bisaDihapus: b.authorUserId === userId,
});

export function bacaWaktu({ waktu, berikutnya }: Pick<PertemuanInput, "waktu" | "berikutnya">, kini: Date): { waktu: Date; berikutnyaAt: Date | null } {
  const mulai = parseClientDateTime(waktu);
  if (!mulai) throw galatIsian({ waktu: "Waktunya tidak terbaca" });
  if (mulai > kini) throw galatIsian({ waktu: "Pertemuan dicatat sesudah berlangsung, jadi waktunya tidak boleh sesudah sekarang" });
  if (!berikutnya) return { waktu: mulai, berikutnyaAt: null };
  const berikutnyaAt = parseClientDateTime(berikutnya);
  if (!berikutnyaAt || berikutnyaAt <= mulai) throw galatIsian({ berikutnya: "Pertemuan berikutnya harus sesudah pertemuan ini" });
  return { waktu: mulai, berikutnyaAt };
}

async function daftar(kunjunganId: string, actor: Actor): Promise<PertemuanDTO[]> {
  const { perawatan } = await muatPerawatan(kunjunganId);
  return (await dal.daftar(perawatan.kunjunganIds)).map((b) => keDTO(b, actor));
}

async function catat(kunjunganId: string, input: PertemuanInput, actor: Actor, permintaanId?: string, kini = new Date()): Promise<PertemuanDTO> {
  const baris = await simpanKiriman(async () => {
    pastikanDirawat(await muatPerawatan(kunjunganId));
    return dal.buat({
      id: permintaanId,
      kunjunganId,
      ...bacaWaktu(input, kini),
      peserta: input.peserta,
      informasi: input.informasi,
      pertanyaan: input.pertanyaan || null,
      keputusan: input.keputusan || null,
      oleh: await resolveActorNama(actor),
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
    });
  }, async () => tolakTerhapus(await kirimanMilik(permintaanId, actor, (id) => dal.cari(id, [kunjunganId])), "Catatan pertemuan"));
  return keDTO(baris, actor);
}

async function hapus(kunjunganId: string, id: string, { alasan }: HapusPertemuanInput, actor: Actor, kini = new Date()): Promise<void> {
  const rawat = await muatPerawatan(kunjunganId);
  pastikanDirawat(rawat);
  const baris = await dal.cari(id, rawat.perawatan.kunjunganIds);
  if (!baris || baris.deletedAt) throw Errors.notFound("Catatan pertemuan tidak ditemukan");
  if (baris.authorUserId !== actor.userId) throw Errors.forbidden(`Catatan ini hanya bisa dihapus oleh ${baris.oleh}`);
  if (!await dal.hapus(id, alasan, kini)) throw Errors.conflict("Catatan ini baru saja dihapus");
}

export const pertemuanService = { daftar, catat, hapus };
