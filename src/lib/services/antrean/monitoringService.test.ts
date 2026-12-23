import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  list: vi.fn(),
  findById: vi.fn(),
  koreksiWaktu: vi.fn(),
  jadwalkanUlang: vi.fn(),
  catat: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/bpjs/server/config", () => ({ getBpjsConfig: () => ({ mode: "mock" }) }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({ list: palsu.list }));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({ create: palsu.catat }));
vi.mock("@/lib/dal/antrean/taskDal", () => ({
  findById: palsu.findById,
  koreksiWaktu: palsu.koreksiWaktu,
  jadwalkanUlang: palsu.jadwalkanUlang,
}));
vi.mock("./antreanMapper", () => ({ toAntreanDTO: (baris: object) => baris }));
vi.mock("./pelaku", () => ({ pelakuDari: async () => ({ nama: "Petugas A", userId: "u-1" }) }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import { makeMonitoringAntreanService } from "./monitoringService";

const KINI = new Date("2026-12-23T03:00:00.000Z");
const TASK_3 = { taskid: 3, waktu: new Date("2026-12-23T01:00:00.000Z") };
const service = makeMonitoringAntreanService({ clock: fixedClock(KINI) });
const koreksi = (waktu: string) =>
  service.koreksiWaktu("t-1", { waktu, alasan: "Salah catat jam" }, { userId: "u-1" } as Actor);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.koreksiWaktu.mockResolvedValue(true);
  palsu.jadwalkanUlang.mockResolvedValue(1);
  palsu.findById.mockResolvedValue({
    id: "t-1",
    antreanId: "a-1",
    kirim: "terkirim",
    ...TASK_3,
    antrean: { tanggal: new Date("2026-12-23T00:00:00.000Z"), jenisPasien: "Lama", tasks: [TASK_3] },
  });
});

describe("list", () => {
  beforeEach(() => palsu.list.mockResolvedValue({ items: [{ id: "a-1" }], nextCursor: "a-1" }));

  it("hanya antrean yang punya task, tanggal bawaan hari ini di zona RS", async () => {
    const malam = makeMonitoringAntreanService({ clock: fixedClock(new Date("2026-12-22T18:00:00.000Z")) });
    await expect(malam.list({ limit: 100 })).resolves.toEqual({ items: [{ id: "a-1" }], cursor: "a-1", mode: "mock" });
    expect(palsu.list).toHaveBeenCalledWith({
      tanggal: new Date("2026-12-23T00:00:00.000Z"),
      adaTask: true,
      limit: 100,
    });
  });

  it("tanggal yang diminta dan penanda perubahan diteruskan", async () => {
    const diubahSejak = new Date("2026-12-20T02:00:00.000Z");
    await service.list({ tanggal: "2026-12-20", diubahSejak, limit: 50 });
    expect(palsu.list.mock.calls[0][0]).toEqual({
      tanggal: new Date("2026-12-20T00:00:00.000Z"),
      diubahSejak,
      adaTask: true,
      limit: 50,
    });
  });
});

describe("koreksiWaktu", () => {
  it("menyimpan waktu baru dan mencatat waktu lamanya", async () => {
    await koreksi("2026-12-23T00:30:00.000Z");
    expect(palsu.koreksiWaktu).toHaveBeenCalledWith(
      "t-1",
      TASK_3.waktu,
      new Date("2026-12-23T00:30:00.000Z"),
      KINI,
      expect.anything(),
    );
    expect(palsu.catat.mock.calls[0][0]).toMatchObject({ aksi: "koreksiWaktu", keterangan: "Salah catat jam" });
  });

  it("menolak waktu di luar tanggal antrean", async () => {
    await expect(koreksi("2026-12-22T01:00:00.000Z")).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("2026-12-23"),
    });
    expect(palsu.koreksiWaktu).not.toHaveBeenCalled();
  });
});

describe("kirimUlang", () => {
  const saring = () => palsu.jadwalkanUlang.mock.calls[0][0];

  it("tanpa pilihan → semua task gagal hari ini", async () => {
    await service.kirimUlang({});
    expect(saring()).toEqual({ tanggal: new Date("2026-12-23T00:00:00.000Z"), taskIds: undefined });
  });

  it("task yang dipilih dikirim ulang tanpa dibatasi tanggal hari ini", async () => {
    await service.kirimUlang({ taskIds: ["t-1"] });
    expect(saring()).toEqual({ tanggal: undefined, taskIds: ["t-1"] });
  });
});
