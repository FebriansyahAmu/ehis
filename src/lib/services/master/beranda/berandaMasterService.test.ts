import { describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import { makeBerandaMasterService } from "./berandaMasterService";

vi.mock("@/lib/db/prisma", () => ({ db: vi.fn() }));

const pelaku = (...izin: string[]) => ({ isSuperuser: false, permissions: new Set(izin.map((i) => `${i}:read`)) }) as unknown as Actor;

function siapkan() {
  const deps = {
    clock: fixedClock(new Date("2026-12-27T02:00:00Z")),
    jumlah: { hitung: vi.fn(async () => ({})) },
    kesiapan: { hitung: vi.fn(async () => []), listRuangDipakai: vi.fn(async () => [{ tipe: "IGD", kelas: null }]) },
    komposisi: { komposisi: vi.fn(async () => ({})) },
    izinPraktik: { listDokterAktif: vi.fn(async () => []) },
    perubahan: { listHarian: vi.fn(async () => []) },
  };
  return { deps, layanan: makeBerandaMasterService(deps) };
}

describe("beranda master menurut izin", () => {
  it("hanya menghitung data yang boleh dibaca akunnya", async () => {
    const { deps, layanan } = siapkan();
    const hasil = await layanan.muat(pelaku("master.view", "master.katalog"));

    expect(deps.jumlah.hitung).toHaveBeenCalledWith(["obat", "bmhp", "tindakan", "laboratorium", "radiologi", "keperawatan", "asesmen"]);
    expect(deps.komposisi.komposisi).toHaveBeenCalledWith(["obat", "laboratorium", "radiologi"]);
    expect(deps.kesiapan.listRuangDipakai).not.toHaveBeenCalled();
    expect(deps.kesiapan.hitung.mock.calls[0]).toEqual([
      expect.not.arrayContaining(["tindakanTarif", "dokterStr", "dokterDpjp"]),
      { hariIni: "2026-12-27", tarif: { tindakan: [], penunjang: [] } },
    ]);
    expect(deps.izinPraktik.listDokterAktif).not.toHaveBeenCalled();
    expect(hasil.izinPraktik).toBeNull();
    expect(hasil.perubahan?.bulanan.baris).toEqual([]);
  });

  it("tidak membaca riwayat perubahan bila tidak ada satu pun data yang boleh dibaca", async () => {
    const { deps, layanan } = siapkan();
    const hasil = await layanan.muat(pelaku("master.view"));

    expect(deps.jumlah.hitung).toHaveBeenCalledWith([]);
    expect(deps.perubahan.listHarian).not.toHaveBeenCalled();
    expect(hasil).toMatchObject({ perubahan: null, izinPraktik: null, kesiapan: [] });
  });

  it("melewati butir tarif bila belum ada ruangan yang merawat pasien", async () => {
    const { deps, layanan } = siapkan();
    deps.kesiapan.listRuangDipakai.mockResolvedValue([{ tipe: "Farmasi", kelas: null }]);
    await layanan.muat(pelaku("master.view", "master.tarif"));

    expect(deps.kesiapan.hitung).toHaveBeenCalledWith([], { hariIni: "2026-12-27", tarif: { tindakan: [], penunjang: [] } });
  });
});
