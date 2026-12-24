import { beforeEach, describe, expect, it, vi } from "vitest";

const dal = vi.hoisted(() => ({ findById: vi.fn(), updateWithVersion: vi.fn(), upsertAddress: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/patientDal", () => dal);

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import { makePatientService } from "./patientService";

const service = makePatientService({ clock: fixedClock(new Date("2026-12-23T03:00:00.000Z")) });
const KTP = { jenis: "KTP", alamat: "Jl. Mawar 1" };
const DRAF = {
  id: "p-1",
  isAnonim: false,
  dataLengkap: false,
  tanggalLahir: null,
  tempatLahir: "Malang",
  statusPerkawinan: "Kawin",
  createdAt: new Date("2026-12-01T03:00:00.000Z"),
  alamat: [KTP],
  penjamin: [],
  alergiAwal: [],
  kontakDarurat: [],
};

async function lengkapSesudah(lama: object, isian: object): Promise<boolean> {
  dal.findById.mockResolvedValue({ ...DRAF, ...lama });
  await service.completePatient("p-1", { expectedVersion: 1, ...isian }, {} as Actor);
  return dal.updateWithVersion.mock.calls[0][2].dataLengkap;
}

beforeEach(() => {
  vi.resetAllMocks();
  dal.updateWithVersion.mockResolvedValue(1);
});

describe("mengubah data pasien", () => {
  it.each<[string, object, object, boolean]>([
    ["tanggal lahir masih kosong", {}, { noHp: "0812345678" }, false],
    ["tanggal lahir baru diisi", {}, { tanggalLahir: "1990-01-02" }, true],
    ["alamat KTP masih kosong", { alamat: [] }, { tanggalLahir: "1990-01-02" }, false],
    ["alamat KTP ikut diisi", { alamat: [] }, { tanggalLahir: "1990-01-02", alamatKtp: KTP }, true],
    ["sudah pernah lengkap", { dataLengkap: true }, { noHp: "0812345678" }, true],
    ["pasien tanpa identitas", { isAnonim: true }, { nama: "Tn. X" }, true],
  ])("%s", async (_, lama, isian, lengkap) => {
    await expect(lengkapSesudah(lama, isian)).resolves.toBe(lengkap);
  });
});
