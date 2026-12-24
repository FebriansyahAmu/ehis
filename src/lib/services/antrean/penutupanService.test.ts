import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ listTertinggal: vi.fn(), findById: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({ listTertinggal: palsu.listTertinggal, findById: palsu.findById }));
vi.mock("./tidakHadirService", () => ({ tidakHadirService: {} }));
vi.mock("./pelaku", () => ({ PELAKU_SISTEM: { nama: "Sistem", userId: null } }));

import { fixedClock } from "@/lib/core/clock";
import { Errors } from "@/lib/errors/appError";
import { makePenutupanService } from "./penutupanService";

const LEWAT_TENGAH_MALAM = new Date("2026-12-22T17:05:00.000Z");
const HARI_INI = new Date("2026-12-23T00:00:00.000Z");
const seratus = Array.from({ length: 100 }, (_, i) => `a-${i}`);

const tandai = vi.fn();
const { tutupTertinggal } = makePenutupanService({ clock: fixedClock(LEWAT_TENGAH_MALAM), tandai });

beforeEach(() => {
  vi.resetAllMocks();
  palsu.findById.mockImplementation(async (id: string) => ({ id, kodebooking: `KODE-${id}` }));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("tutupTertinggal", () => {
  it("menutup antrean dari hari sebelumnya atas nama sistem", async () => {
    palsu.listTertinggal.mockResolvedValue(["a-1", "a-2"]);
    await expect(tutupTertinggal()).resolves.toEqual({ ditutup: 2, ditahan: 0 });
    expect(palsu.listTertinggal).toHaveBeenCalledExactlyOnceWith({ sebelum: HARI_INI, sesudah: undefined, limit: 100 });
    expect(tandai.mock.calls.map(([a, pelaku]) => [a.id, pelaku.nama])).toEqual([
      ["a-1", "Sistem"],
      ["a-2", "Sistem"],
    ]);
  });

  it("yang ditahan tidak menghalangi halaman berikutnya", async () => {
    palsu.listTertinggal.mockResolvedValueOnce(seratus).mockResolvedValueOnce(["b-1"]);
    tandai.mockImplementation(async ({ id }: { id: string }) => {
      if (id.startsWith("a-")) throw Errors.forbiddenState("sudah ada rekam medis");
    });
    await expect(tutupTertinggal()).resolves.toEqual({ ditutup: 1, ditahan: 100 });
    expect(palsu.listTertinggal.mock.calls[1][0]).toMatchObject({ sesudah: "a-99" });
  });

  it("galat tak terduga pada satu antrean dicatat, yang lain tetap ditutup", async () => {
    const catat = vi.spyOn(console, "error").mockImplementation(() => {});
    palsu.listTertinggal.mockResolvedValue(["a-1", "a-2"]);
    tandai.mockRejectedValueOnce(new Error("koneksi putus"));
    await expect(tutupTertinggal()).resolves.toEqual({ ditutup: 1, ditahan: 1 });
    expect(catat).toHaveBeenCalledExactlyOnceWith("[antrean-tutup] KODE-a-1 gagal:", "koneksi putus");
  });
});
