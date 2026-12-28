import * as defaultDal from "@/lib/dal/master/matriks/matriksDal";
import type { Tautan } from "@/lib/dal/master/matriks/matriksDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { berlakuDi, JENIS_FARMASI, JENIS_LAYANAN, type JenisBaris } from "@/lib/master/matriks/jenis";
import { susunRuangan } from "@/lib/master/matriks/ruangan";
import type { BarisPerubahan, HasilPerubahanDTO, MatriksDTO, PerubahanMatriks } from "@/lib/schemas/master/matriks/matriks";
import { SUMBER, type MatriksDal } from "./sumberBaris";

const tautanDari = (baris: readonly BarisPerubahan[]): Tautan[] =>
  baris.flatMap(({ id, ruanganIds }) => ruanganIds.map((ruanganId) => ({ barisId: id, ruanganId })));

const barisDari = (jenis: JenisBaris, tautan: readonly Tautan[]): BarisPerubahan[] =>
  [...Map.groupBy(tautan, ({ barisId }) => barisId)].map(([id, isi]) => ({ jenis, id, ruanganIds: isi.map(({ ruanganId }) => ruanganId) }));

export function makeMatriksService({ jenis: semuaJenis, dal = defaultDal }: { jenis: readonly JenisBaris[]; dal?: MatriksDal }) {
  const perJenis = (baris: readonly BarisPerubahan[]) =>
    semuaJenis.map((jenis) => ({ jenis, baris: baris.filter((b) => b.jenis === jenis) })).filter((kelompok) => kelompok.baris.length > 0);

  async function muat(): Promise<MatriksDTO> {
    const [unit, semuaRuangan, katalog] = await Promise.all([
      dal.listUnit(),
      dal.listRuangan(),
      Promise.all(semuaJenis.map((jenis) => SUMBER[jenis].muat(dal))),
    ]);
    const aktif = new Set(semuaRuangan.map(({ id }) => id));
    const baris = katalog.flat().map((b) => ({ ...b, ruanganIds: b.ruanganIds.filter((id) => aktif.has(id)) }));
    const tertaut = new Set(baris.flatMap(({ ruanganIds }) => ruanganIds));
    const ruangan = semuaRuangan.filter(({ id, locationType }) => tertaut.has(id) || semuaJenis.some((jenis) => berlakuDi(jenis, locationType)));
    return { ruangan: susunRuangan(unit, ruangan), baris };
  }

  async function pastikanBisaDitautkan(baris: readonly BarisPerubahan[], tx: Tx): Promise<void> {
    for (const kelompok of perJenis(baris)) {
      const ids = [...new Set(kelompok.baris.map(({ id }) => id))];
      if ((await dal.hitungBaris(kelompok.jenis, ids, tx)) !== ids.length) {
        throw Errors.notFound(`${SUMBER[kelompok.jenis].sebutan} tidak ditemukan atau sudah nonaktif`);
      }
    }

    const ids = [...new Set(baris.flatMap(({ ruanganIds }) => ruanganIds))];
    const ruangan = new Map((await dal.listTipeRuangan(ids, tx)).map((r) => [r.id, r]));
    for (const { jenis, ruanganIds } of baris) {
      for (const id of ruanganIds) {
        const tujuan = ruangan.get(id);
        if (!tujuan) throw Errors.notFound("Ruangan tidak ditemukan atau sudah nonaktif");
        if (!berlakuDi(jenis, tujuan.locationType)) {
          throw Errors.validation(`${SUMBER[jenis].sebutan} ${SUMBER[jenis].ditolak} ${tujuan.nama}`);
        }
      }
    }
  }

  async function ubah({ boleh, baris }: PerubahanMatriks): Promise<HasilPerubahanDTO> {
    return transaction(async (tx) => {
      if (boleh) await pastikanBisaDitautkan(baris, tx);
      const tulis = boleh ? dal.tambahTautan : dal.hapusTautan;
      const berubah: BarisPerubahan[] = [];
      for (const { jenis, baris: isi } of perJenis(baris)) berubah.push(...barisDari(jenis, await tulis(jenis, tautanDari(isi), tx)));
      return { baris: berubah };
    });
  }

  return { muat, ubah };
}

export const matriksLayananService = makeMatriksService({ jenis: JENIS_LAYANAN });
export const matriksFarmasiService = makeMatriksService({ jenis: JENIS_FARMASI });
