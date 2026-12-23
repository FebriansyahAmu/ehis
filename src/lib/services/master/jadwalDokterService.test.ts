import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/prisma", () => ({ db: vi.fn(), transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/dokterDal", () => ({ findById: async () => ({ id: "d-1" }) }));
vi.mock("@/lib/dal/master/jadwalDokterDal", () => ({}));
vi.mock("@/lib/dal/ruanganDal", () => ({ listLocationsByType: vi.fn() }));
vi.mock("./poliklinik", () => ({ pastikanPoliklinik: vi.fn() }));

import { fixedClock } from "@/lib/core/clock";
import type * as jadwalDokterDal from "@/lib/dal/master/jadwalDokterDal";
import { makeJadwalDokterService } from "./jadwalDokterService";

const KINI = new Date("2026-12-23T01:00:00.000Z");
const ISI = { hari: 1, jamMulai: "08:00", jamSelesai: "12:00", kuotaJkn: 20, kuotaNonJkn: 5, menitPerPasien: 10 };
const JADWAL = {
  id: "j-1",
  status: "Aktif",
  sumber: "HFIS",
  syncedAt: null,
  version: 2,
  dokter: {
    id: "d-1",
    statusPraktik: "Cuti",
    pegawai: { gelarDepan: "dr.", namaLengkap: "Anisa", gelarBelakang: null },
  },
  location: { id: "r-1", nama: "Poli Dalam", antreanPoli: null },
  slots: [
    { id: "s-1", ...ISI },
    { id: "s-2", ...ISI, hari: 2 },
  ],
};

const dal = {
  findById: vi.fn(),
  create: vi.fn(),
  ubah: vi.fn(),
  hapus: vi.fn(),
  hitungAntrean: vi.fn(),
  listSlotTerhapus: vi.fn(),
  hapusSlot: vi.fn(),
  simpanSlot: vi.fn(),
  tambahSlot: vi.fn(),
};
const service = makeJadwalDokterService({ clock: fixedClock(KINI), dal: dal as unknown as typeof jadwalDokterDal });

beforeEach(() => {
  vi.resetAllMocks();
  dal.findById.mockResolvedValue(JADWAL);
  dal.ubah.mockResolvedValue(true);
  dal.hapus.mockResolvedValue(true);
  dal.hitungAntrean.mockResolvedValue(0);
  dal.listSlotTerhapus.mockResolvedValue([]);
});

describe("jadwal dokter", () => {
  it("menyertakan status praktik dokter dan pendaftaran poli di antrean", async () => {
    await expect(service.detail("j-1")).resolves.toMatchObject({
      dokter: { aktif: false },
      poli: { kode: null, terimaAntrean: false },
    });
  });

  it("dokter dan poli yang sama ditolak dengan pesan yang jelas", async () => {
    dal.create.mockRejectedValue(Object.assign(new Error("unik"), { code: "P2002" }));
    const input = { dokterId: "d-1", locationId: "r-1", status: "Aktif" as const, slots: [] };
    await expect(service.buat(input)).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Dokter ini sudah punya jadwal di poliklinik tersebut",
    });
  });

  it("jam yang diubah menandai jadwal manual; slot lama dipertahankan, dihapus, atau ditambah", async () => {
    await service.ubah("j-1", { expectedVersion: 2, slots: [{ id: "s-1", ...ISI, kuotaJkn: 30 }, { ...ISI, hari: 5 }] });
    expect(dal.ubah).toHaveBeenCalledWith("j-1", 2, { status: undefined, sumber: "Manual" }, {});
    expect(dal.hapusSlot).toHaveBeenCalledWith(["s-2"], KINI, {});
    expect(dal.simpanSlot).toHaveBeenCalledWith("s-1", { ...ISI, kuotaJkn: 30 }, {});
    expect(dal.tambahSlot).toHaveBeenCalledWith("j-1", [{ ...ISI, hari: 5 }], {});
  });

  it("sesi yang baru dihapus dipulihkan saat ditambahkan lagi, sesi yang tidak dikenal ditolak", async () => {
    dal.listSlotTerhapus.mockResolvedValue([{ id: "s-9", ...ISI, hari: 3 }]);
    await service.ubah("j-1", { expectedVersion: 2, slots: [...JADWAL.slots, { ...ISI, hari: 3 }] });
    expect(dal.simpanSlot).toHaveBeenCalledWith("s-9", { ...ISI, hari: 3 }, {});
    expect(dal.tambahSlot).toHaveBeenCalledWith("j-1", [], {});
    await expect(service.ubah("j-1", { expectedVersion: 2, slots: [{ id: "asing", ...ISI }] })).rejects.toMatchObject({
      code: "VALIDATION",
    });
  });

  it("versi basi tidak mengubah jam", async () => {
    dal.ubah.mockResolvedValue(false);
    await expect(service.ubah("j-1", { expectedVersion: 1, slots: [] })).rejects.toMatchObject({
      code: "CONFLICT_VERSION",
    });
    expect(dal.hapusSlot).not.toHaveBeenCalled();
  });

  it("jadwal yang sudah dipakai antrean tidak bisa dihapus", async () => {
    dal.hitungAntrean.mockResolvedValue(3);
    await expect(service.hapus("j-1", 2)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(dal.hapus).not.toHaveBeenCalled();
    dal.hitungAntrean.mockResolvedValue(0);
    await expect(service.hapus("j-1", 2)).resolves.toBeUndefined();
  });
});
