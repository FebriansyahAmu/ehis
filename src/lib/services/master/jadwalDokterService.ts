import { systemClock, type Clock } from "@/lib/core/clock";
import { findById as findDokter } from "@/lib/dal/dokterDal";
import * as defaultDal from "@/lib/dal/master/jadwalDokterDal";
import type { DataSlot, JadwalDokterEntity } from "@/lib/dal/master/jadwalDokterDal";
import { listLocationsByType } from "@/lib/dal/ruanganDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { rencanaSlot } from "@/lib/master/jadwalDokter/rencanaSlot";
import { SPESIALIS_LABEL } from "@/lib/schemas/dokter";
import type {
  BuatJadwalDokterInput,
  JadwalDokterDTO,
  JadwalDokterQuery,
  PilihanJadwalDTO,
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
  dokter: {
    id: j.dokter.id,
    nama: namaTampilPegawai(j.dokter.pegawai),
    aktif: j.dokter.statusPraktik === "Aktif",
  },
  poli: {
    locationId: j.location.id,
    nama: j.location.nama,
    kode: j.location.antreanPoli?.kode ?? null,
    terimaAntrean: j.location.antreanPoli?.aktif ?? false,
  },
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

  async function pilihan(): Promise<PilihanJadwalDTO> {
    const [dokter, poli] = await Promise.all([dal.listPilihanDokter(), listLocationsByType("Rawat_Jalan")]);
    return {
      dokter: dokter.map((d) => ({
        id: d.id,
        nama: namaTampilPegawai(d.pegawai),
        spesialis: SPESIALIS_LABEL[d.spesialisKode],
      })),
      poli: poli.map(({ id, nama }) => ({ id, nama })),
    };
  }

  async function buat(input: BuatJadwalDokterInput): Promise<JadwalDokterDTO> {
    if (!(await findDokter(input.dokterId))) throw Errors.validation("Dokter tidak ditemukan");
    await pastikanPoliklinik(input.locationId);
    const jadwal = dal.create({ ...input, slots: input.slots.map(dataSlot) });
    return toDTO(await tolakKembar(jadwal, "Dokter ini sudah punya jadwal di poliklinik tersebut"));
  }

  async function ubah(id: string, input: UbahJadwalDokterInput): Promise<JadwalDokterDTO> {
    const { expectedVersion, status, slots } = input;
    await transaction(async (tx) => {
      const lama = await dal.findById(id, tx);
      if (!lama) throw Errors.notFound("Jadwal dokter tidak ditemukan");
      if (!(await dal.ubah(id, expectedVersion, { status, sumber: "Manual" }, tx))) throw Errors.conflictVersion();
      if (!slots) return;

      const dikenal = new Set(lama.slots.map((s) => s.id));
      if (slots.some((s) => s.id !== undefined && !dikenal.has(s.id))) {
        throw Errors.validation("Sesi ini sudah dihapus. Muat ulang jadwalnya");
      }
      const rencana = rencanaSlot(lama.slots, await dal.listSlotTerhapus(id, tx), slots);
      await dal.hapusSlot(rencana.hapus, clock.now(), tx);
      for (const s of rencana.simpan) await dal.simpanSlot(s.id, dataSlot(s), tx);
      await dal.tambahSlot(id, rencana.tambah.map(dataSlot), tx);
    });
    return detail(id);
  }

  async function hapus(id: string, version: number): Promise<void> {
    await transaction(async (tx) => {
      if (!(await dal.findById(id, tx))) throw Errors.notFound("Jadwal dokter tidak ditemukan");
      if ((await dal.hitungAntrean(id, tx)) > 0) {
        throw Errors.forbiddenState("Jadwal ini sudah dipakai antrean. Ubah statusnya menjadi Nonaktif");
      }
      if (!(await dal.hapus(id, version, tx))) throw Errors.conflictVersion();
    });
  }

  return { list, detail, pilihan, buat, ubah, hapus };
}

export const jadwalDokterService = makeJadwalDokterService();
