import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

vi.mock("@/lib/dal/akses/penegakanAksesDal", () => ({}));
vi.mock("@/lib/dal/pegawaiDal", () => ({}));

import { makePenegakanAksesService } from "./penegakanAksesService";

const ADMIN = { userId: "u-1", isSuperuser: true } as Actor;
const dal = { terakhir: vi.fn(), tambah: vi.fn(async (isi: object) => ({ id: "b", dicatatAt: new Date("2027-01-01T05:00:00.000Z"), ...isi })) };
const layanan = makePenegakanAksesService(dal as never, async () => "Admin RS");

beforeEach(() => {
  vi.clearAllMocks();
  dal.terakhir.mockResolvedValue(null);
});

describe("penegakan akses", () => {
  it("bawaannya hanya mencatat", async () => {
    await expect(layanan.kini()).resolves.toEqual({ mode: "catat", alasan: null, oleh: null, sejak: null });
  });

  it("menyimpan siapa yang mengubah dan alasannya", async () => {
    await expect(layanan.atur({ mode: "tegakkan", alasan: "Unit kerja sudah lengkap" }, ADMIN)).resolves.toEqual({
      mode: "tegakkan", alasan: "Unit kerja sudah lengkap", oleh: "Admin RS", sejak: "2027-01-01T05:00:00.000Z",
    });
  });

  it("mode yang sama tidak ditulis lagi", async () => {
    await layanan.atur({ mode: "catat", alasan: "Dikembalikan" }, ADMIN);
    expect(dal.tambah).not.toHaveBeenCalled();
  });

  it("hanya administrator", async () => {
    await expect(layanan.atur({ mode: "tegakkan", alasan: "Coba-coba" }, { ...ADMIN, isSuperuser: false })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.tambah).not.toHaveBeenCalled();
  });
});
