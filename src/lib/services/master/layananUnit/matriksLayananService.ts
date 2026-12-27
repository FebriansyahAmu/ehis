import * as defaultDal from "@/lib/dal/master/layananUnit/matriksDal";
import type { Tautan } from "@/lib/dal/master/layananUnit/matriksDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { berlakuDi, JENIS_BARIS, melayani, type JenisBaris } from "@/lib/master/layananUnit/berlaku";
import { susunRuangan } from "@/lib/master/layananUnit/ruangan";
import type { BarisLayananDTO, BarisPerubahan, HasilPerubahanDTO, MatriksLayananDTO, PerubahanLayananInput } from "@/lib/schemas/master/layananUnit/matriks";

type Dal = typeof defaultDal;

const SEBUTAN: Record<JenisBaris, string> = {
  tindakan: "Tindakan",
  lab: "Pemeriksaan laboratorium",
  rad: "Pemeriksaan radiologi",
};

const perJenis = (baris: readonly BarisPerubahan[]) =>
  JENIS_BARIS.map((jenis) => ({ jenis, baris: baris.filter((b) => b.jenis === jenis) })).filter((kelompok) => kelompok.baris.length > 0);

const tautanDari = (baris: readonly BarisPerubahan[]): Tautan[] =>
  baris.flatMap(({ id, ruanganIds }) => ruanganIds.map((ruanganId) => ({ barisId: id, ruanganId })));

const barisDari = (jenis: JenisBaris, tautan: readonly Tautan[]): BarisPerubahan[] =>
  [...Map.groupBy(tautan, ({ barisId }) => barisId)].map(([id, isi]) => ({ jenis, id, ruanganIds: isi.map(({ ruanganId }) => ruanganId) }));

export function makeMatriksLayananService(deps: { dal?: Dal } = {}) {
  const dal = deps.dal ?? defaultDal;

  async function muat(): Promise<MatriksLayananDTO> {
    const [unit, semuaRuangan, tindakan, lab, radiologi] = await Promise.all([
      dal.listUnit(),
      dal.listRuangan(),
      dal.listTindakan(),
      dal.listLab(),
      dal.listRadiologi(),
    ]);
    const aktif = new Set(semuaRuangan.map(({ id }) => id));
    const ruanganDari = (tautan: readonly { locationId: string }[]) =>
      tautan.map(({ locationId }) => locationId).filter((id) => aktif.has(id));

    const baris: BarisLayananDTO[] = [
      ...tindakan.map(({ id, kode, nama, kategori, kompleksitas, layanan }) => ({
        id, jenis: "tindakan" as const, kode, nama, kategori, keterangan: kompleksitas, ruanganIds: ruanganDari(layanan),
      })),
      ...lab.map(({ id, kode, nama, kategori, layananUnits }) => ({
        id, jenis: "lab" as const, kode, nama, kategori: "Laboratorium", keterangan: kategori, ruanganIds: ruanganDari(layananUnits),
      })),
      ...radiologi.map(({ id, kode, nama, modalitas, layananUnits }) => ({
        id, jenis: "rad" as const, kode, nama, kategori: "Radiologi", keterangan: modalitas, ruanganIds: ruanganDari(layananUnits),
      })),
    ];
    const dipakai = new Set(baris.flatMap(({ ruanganIds }) => ruanganIds));
    const ruangan = semuaRuangan.filter(({ id, locationType }) => melayani(locationType) || dipakai.has(id));
    return { ruangan: susunRuangan(unit, ruangan), baris };
  }

  async function pastikanBisaDitautkan(baris: readonly BarisPerubahan[], tx: Tx): Promise<void> {
    for (const kelompok of perJenis(baris)) {
      const ids = [...new Set(kelompok.baris.map(({ id }) => id))];
      if ((await dal.hitungBaris(kelompok.jenis, ids, tx)) !== ids.length) {
        throw Errors.notFound(`${SEBUTAN[kelompok.jenis]} tidak ditemukan atau sudah nonaktif`);
      }
    }

    const ids = [...new Set(baris.flatMap(({ ruanganIds }) => ruanganIds))];
    const ruangan = new Map((await dal.listTipeRuangan(ids, tx)).map((r) => [r.id, r]));
    for (const { jenis, ruanganIds } of baris) {
      for (const id of ruanganIds) {
        const tujuan = ruangan.get(id);
        if (!tujuan) throw Errors.notFound("Ruangan tidak ditemukan atau sudah nonaktif");
        if (!berlakuDi(jenis, tujuan.locationType)) {
          throw Errors.validation(`${SEBUTAN[jenis]} tidak dikerjakan di ${tujuan.nama}`);
        }
      }
    }
  }

  async function ubah({ boleh, baris }: PerubahanLayananInput): Promise<HasilPerubahanDTO> {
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

export const matriksLayananService = makeMatriksLayananService();
