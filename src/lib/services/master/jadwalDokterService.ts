import { systemClock, type Clock } from "@/lib/core/clock";
import { findById as findDokter } from "@/lib/dal/dokterDal";
import * as defaultDal from "@/lib/dal/master/jadwalDokterDal";
import type { DataSlot, JadwalDokterEntity } from "@/lib/dal/master/jadwalDokterDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type {
  BuatJadwalDokterInput,
  JadwalDokterDTO,
  JadwalDokterQuery,
  SlotInput,
  StatusJadwal,
  UbahJadwalDokterInput,
} from "@/lib/schemas/master/jadwalDokter";
import { namaTampilPegawai } from "@/lib/services/actorName";
import { pastikanPoliklinik } from "@/lib/services/master/poliklinik";

const dataSlot = ({ hari, jamMulai, jamSelesai, kuotaJkn, kuotaNonJkn, menitPerPasien }: SlotInput): DataSlot => ({
  hari,
  jamMulai,
  jamSelesai,
  kuotaJkn,
  kuotaNonJkn,
  menitPerPasien,
});

const toDTO = (j: JadwalDokterEntity): JadwalDokterDTO => ({
  id: j.id,
  dokter: { id: j.dokter.id, nama: namaTampilPegawai(j.dokter.pegawai) },
  poli: { locationId: j.location.id, nama: j.location.nama },
  status: j.status as StatusJadwal,
  sumber: j.sumber as JadwalDokterDTO["sumber"],
  syncedAt: j.syncedAt?.toISOString() ?? null,
  slots: j.slots.map((s) => ({ id: s.id, ...dataSlot(s) })),
  version: j.version,
});

export function makeJadwalDokterService(deps: { clock?: Clock; dal?: typeof defaultDal } = {}) {
  const clock = deps.clock ?? systemClock;
  const dal = deps.dal ?? defaultDal;

  async function list(query: JadwalDokterQuery): Promise<JadwalDokterDTO[]> {
    return (await dal.list(query)).map(toDTO);
  }

  async function detail(id: string): Promise<JadwalDokterDTO> {
    const jadwal = await dal.findById(id);
    if (!jadwal) throw Errors.notFound("Jadwal dokter tidak ditemukan");
    return toDTO(jadwal);
  }

  async function buat(input: BuatJadwalDokterInput): Promise<JadwalDokterDTO> {
    if (!(await findDokter(input.dokterId))) throw Errors.validation("Dokter tidak ditemukan");
    await pastikanPoliklinik(input.locationId);
    return toDTO(await dal.create({ ...input, slots: input.slots.map(dataSlot) }));
  }

  async function ubah(id: string, input: UbahJadwalDokterInput): Promise<JadwalDokterDTO> {
    const { expectedVersion, status, slots } = input;
    await transaction(async (tx) => {
      const lama = await dal.findById(id, tx);
      if (!lama) throw Errors.notFound("Jadwal dokter tidak ditemukan");
      if (!(await dal.ubah(id, expectedVersion, { status }, tx))) throw Errors.conflictVersion();
      if (!slots) return;

      const idLama = new Set(lama.slots.map((s) => s.id));
      const dipertahankan = slots.filter((s): s is SlotInput & { id: string } => s.id !== undefined);
      if (dipertahankan.some((s) => !idLama.has(s.id))) throw Errors.validation("Slot jadwal tidak dikenal");
      const idBaru = new Set(dipertahankan.map((s) => s.id));

      await dal.hapusSlot([...idLama].filter((x) => !idBaru.has(x)), clock.now(), tx);
      for (const s of dipertahankan) await dal.ubahSlot(s.id, dataSlot(s), tx);
      await dal.tambahSlot(id, slots.filter((s) => s.id === undefined).map(dataSlot), tx);
    });
    return detail(id);
  }

  return { list, detail, buat, ubah };
}

export const jadwalDokterService = makeJadwalDokterService();
