import { batasDarurat, bolehAkses } from "@/lib/akses/hakAkses";
import type { SebabDarurat } from "@/lib/akses/darurat";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/akses/aksesDaruratDal";
import * as defaultKunjunganDal from "@/lib/dal/kunjunganDal";
import { Errors } from "@/lib/errors/appError";
import type { AreaRawat } from "@/lib/kunjungan/areaRawat";
import type {
  AksesDaruratDTO, AksesDibukaDTO, BukaDaruratInput, CariDaruratQuery, DaftarDaruratQuery, PasienDaruratDTO,
} from "@/lib/schemas/akses/akses";
import { resolveActorNama } from "@/lib/services/actorName";
import { periksaAkses as periksaAksesAsli } from "./aksesPasien";

const HARI_MS = 24 * 60 * 60 * 1000;

interface Ketergantungan {
  dal?: typeof defaultDal;
  kunjunganDal?: Pick<typeof defaultKunjunganDal, "findById">;
  periksaAkses?: typeof periksaAksesAsli;
  namaPetugas?: typeof resolveActorNama;
  clock?: Clock;
}

export function makeAksesDaruratService({
  dal = defaultDal, kunjunganDal = defaultKunjunganDal, periksaAkses = periksaAksesAsli, namaPetugas = resolveActorNama, clock = systemClock,
}: Ketergantungan = {}) {
  async function cari({ noRm }: CariDaruratQuery, actor: Actor): Promise<PasienDaruratDTO[]> {
    const dirawat = await dal.cariDirawat(noRm);
    const [ruangan, akses] = await Promise.all([
      dal.namaRuangan(dirawat.flatMap(({ ruanganId }) => ruanganId ?? [])),
      Promise.all(dirawat.map((k) => periksaAkses(actor, k))),
    ]);
    return dirawat.map(({ id, areaRawat, ruanganId, pasien }, i) => ({
      kunjunganId: id,
      nama: pasien.nama,
      noRm: pasien.noRm,
      area: areaRawat,
      ruangan: (ruanganId && ruangan.get(ruanganId)) || null,
      bisaDibuka: bolehAkses(akses[i], "tulis"),
    }));
  }

  async function buka({ kunjunganId, sebab, keterangan }: BukaDaruratInput, actor: Actor): Promise<AksesDibukaDTO> {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    const { id, patientId, areaRawat: area } = kunjungan;
    const { bebas, dirawat, hak } = await periksaAkses(actor, kunjungan);
    if (bebas || hak?.tulis) return { kunjunganId: id, area, sampai: hak?.sampai?.toISOString() ?? null };
    if (!dirawat) throw Errors.forbiddenState("Akses darurat hanya untuk pasien yang sedang dirawat");
    const mulaiAt = clock.now();
    const berakhirAt = batasDarurat(mulaiAt);
    await dal.buat({
      userId: actor.userId, pegawaiId: actor.pegawaiId, pegawaiNama: await namaPetugas(actor),
      patientId, kunjunganId: id, area, sebab, keterangan: keterangan || null, mulaiAt, berakhirAt,
    });
    return { kunjunganId: id, area, sampai: berakhirAt.toISOString() };
  }

  async function daftar({ hari }: DaftarDaruratQuery): Promise<AksesDaruratDTO[]> {
    const baris = await dal.daftar(new Date(clock.now().getTime() - hari * HARI_MS));
    return baris.map((b) => ({
      id: b.id,
      petugas: b.pegawai_nama,
      pasien: { nama: b.pasien_nama, noRm: b.no_rm },
      area: b.area as AreaRawat,
      sebab: b.sebab as SebabDarurat,
      keterangan: b.keterangan,
      mulai: b.mulai_at.toISOString(),
      berakhir: b.berakhir_at.toISOString(),
      bagian: b.bagian,
    }));
  }

  return { cari, buka, daftar };
}

export const aksesDaruratService = makeAksesDaruratService();
