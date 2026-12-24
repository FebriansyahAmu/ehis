import { beforeEach, describe, expect, it, vi } from "vitest";

const dal = vi.hoisted(() => ({
  findById: vi.fn(),
  findByNikHash: vi.fn(),
  updateWithVersion: vi.fn(),
  upsertAddress: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/patientDal", () => dal);
vi.mock("@/lib/crypto/pii", () => ({
  encryptPii: (v: string) => `enc:${v}`,
  decryptPii: (v: string) => v.replace("enc:", ""),
  hashPii: (v: string) => `hash:${v}`,
  maskPii: () => "•••",
}));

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

const NIK = "3500000205840001";
const ANONIM = {
  isAnonim: true,
  dataLengkap: true,
  nama: "TN. ANONYM-1432",
  tanggalLahir: new Date("1986-01-01T00:00:00.000Z"),
  tempatLahir: null,
  statusPerkawinan: null,
  kewarganegaraan: "Tidak Diketahui",
  alamat: [],
};
const DIKENALI = { nik: NIK, nama: "BUDI SANTOSO", tanggalLahir: "1984-05-02" };

function ubah(lama: object, isian: object) {
  dal.findById.mockResolvedValue({ ...DRAF, ...lama });
  return service.completePatient("p-1", { expectedVersion: 1, ...isian }, {} as Actor);
}

async function patchDari(lama: object, isian: object) {
  await ubah(lama, isian);
  return dal.updateWithVersion.mock.calls[0][2];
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
    ["pasien tanpa identitas", ANONIM, { nama: "Tn. X" }, true],
    ["identitas baru diketahui, data lain masih kosong", ANONIM, DIKENALI, false],
    [
      "identitas baru diketahui beserta data lainnya",
      ANONIM,
      { ...DIKENALI, tempatLahir: "Malang", statusPerkawinan: "Kawin", alamatKtp: KTP },
      true,
    ],
  ])("%s", async (_, lama, isian, lengkap) => {
    await expect(patchDari(lama, isian)).resolves.toMatchObject({ dataLengkap: lengkap });
  });

  it("penanda tak dikenal dilepas begitu nama, tanggal lahir, dan NIK terisi", async () => {
    await expect(patchDari(ANONIM, DIKENALI)).resolves.toMatchObject({
      isAnonim: false,
      kewarganegaraan: "WNI",
      nikHash: `hash:${NIK}`,
    });
  });

  it.each([
    ["tanpa NIK", { nama: "BUDI SANTOSO" }],
    ["nama masih sementara", { nik: NIK, tanggalLahir: "1984-05-02" }],
    ["tanggal lahir masih perkiraan umur", { nik: NIK, nama: "BUDI SANTOSO" }],
  ])("penanda tak dikenal bertahan, %s", async (_, isian) => {
    await expect(patchDari(ANONIM, isian)).resolves.not.toHaveProperty("isAnonim");
  });

  it("pasien yang identitasnya sudah jelas tidak disentuh penandanya", async () => {
    await expect(patchDari({}, DIKENALI)).resolves.not.toHaveProperty("isAnonim");
  });

  it("menolak NIK milik pasien lain dan menyebut nomor RM-nya", async () => {
    dal.findByNikHash.mockResolvedValue({ id: "p-2", nama: "BUDI S", noRm: "26120007" });
    await expect(ubah(ANONIM, DIKENALI)).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("26120007"),
    });
    expect(dal.updateWithVersion).not.toHaveBeenCalled();
  });

  it("NIK yang sudah dipakai pasien ini sendiri boleh dikirim lagi", async () => {
    dal.findByNikHash.mockResolvedValue({ id: "p-1", nama: "BUDI SANTOSO", noRm: "26120001" });
    await expect(ubah(ANONIM, DIKENALI)).resolves.toMatchObject({ id: "p-1" });
  });

  it("NIK yang keburu dipakai pasien lain ditolak sebagai data kembar", async () => {
    dal.updateWithVersion.mockRejectedValue({ code: "P2002" });
    await expect(ubah(ANONIM, DIKENALI)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
