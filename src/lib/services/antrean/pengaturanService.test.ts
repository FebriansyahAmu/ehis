import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ listLocationsByType: vi.fn(), lepasTertahanPoli: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({ hitungDiLoket: vi.fn() }));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({}));
vi.mock("@/lib/dal/antrean/riwayatDal", () => ({ create: vi.fn() }));
vi.mock("@/lib/dal/antrean/sesiLoketDal", () => ({ findTerbukaLoket: vi.fn() }));
vi.mock("@/lib/dal/antrean/taskDal", () => ({ lepasTertahanPoli: palsu.lepasTertahanPoli }));
vi.mock("@/lib/dal/ruanganDal", () => ({ listLocationsByType: palsu.listLocationsByType }));
vi.mock("@/lib/services/master/poliklinik", () => ({ pastikanPoliklinik: vi.fn() }));
vi.mock("./pelaku", () => ({ pelakuDari: vi.fn() }));

import type * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import { makePengaturanAntreanService } from "./pengaturanService";

const loket = (id: string, huruf: string | null, urutan = 0, layanan = "Admisi") => ({
  id,
  huruf,
  urutan,
  posId: "pos-1",
  nama: `Loket ${huruf}`,
  terimaNomor: true,
  version: 0,
  pos: { layanan },
});
const pos = (id: string, urutan: number, daftar: object[] = []) => ({
  id,
  urutan,
  nama: id,
  layanan: "Admisi",
  kelompokPasienBaru: [],
  poli: [],
  depo: [],
  loket: daftar,
  version: 0,
});

const dal = {
  listPos: vi.fn(),
  findPos: vi.fn(),
  createPos: vi.fn(),
  ubahPos: vi.fn(),
  gantiPoliPos: vi.fn(),
  gantiDepoPos: vi.fn(),
  hapusPos: vi.fn(),
  findLoket: vi.fn(),
  listHuruf: vi.fn(),
  createLoket: vi.fn(),
  findPemilikHuruf: vi.fn(),
  gantiHuruf: vi.fn(),
  ubahLoket: vi.fn(),
  listPoli: vi.fn(),
  findPoli: vi.fn(),
  ubahPoli: vi.fn(),
};
const service = makePengaturanAntreanService({ dal: dal as unknown as typeof pengaturanDal });
const kembar = Object.assign(new Error("unik"), { code: "P2002" });

beforeEach(() => {
  vi.resetAllMocks();
  dal.listHuruf.mockResolvedValue(["A", "B", "D"]);
  dal.createPos.mockResolvedValue(pos("pos-baru", 3));
  dal.findPos.mockResolvedValue(pos("pos-1", 0, [loket("l-a", "A", 0), loket("l-b", "B", 4)]));
  dal.findLoket.mockResolvedValue(loket("l-a", "A"));
  dal.findPemilikHuruf.mockResolvedValue(null);
  dal.ubahLoket.mockResolvedValue(true);
});

describe("pos", () => {
  it("pos baru masuk urutan terakhir dan loketnya memakai huruf yang belum terpakai", async () => {
    dal.listPos.mockResolvedValue([pos("a", 0), pos("b", 2)]);
    await service.buatPos({
      nama: "Eksekutif",
      layanan: "Admisi",
      kelompokPasienBaru: [],
      poliIds: ["p-1"],
      jumlahLoket: 2,
    });
    expect(dal.createPos).toHaveBeenCalledWith(expect.objectContaining({ nama: "Eksekutif", urutan: 3 }), {});
    expect(dal.gantiPoliPos).toHaveBeenCalledWith("pos-baru", ["p-1"], {});
    expect(dal.createLoket.mock.calls.map(([d]) => [d.nama, d.huruf, d.urutan])).toEqual([
      ["Loket 1", "C", 0],
      ["Loket 2", "E", 1],
    ]);
  });

  it("loket pos farmasi tanpa huruf dan tanpa poli", async () => {
    dal.listPos.mockResolvedValue([]);
    await service.buatPos({
      nama: "Farmasi",
      layanan: "Farmasi",
      kelompokPasienBaru: [],
      poliIds: ["p-1"],
      jumlahLoket: 1,
    });
    expect(dal.gantiPoliPos).not.toHaveBeenCalled();
    expect(dal.createLoket.mock.calls.map(([d]) => [d.nama, d.huruf])).toEqual([["Loket farmasi 1", null]]);
    expect(dal.listHuruf).not.toHaveBeenCalled();
  });

  it("nama yang sama ditolak dengan pesan yang jelas", async () => {
    dal.ubahPos.mockRejectedValue(kembar);
    await expect(service.ubahPos("pos-1", { expectedVersion: 0, nama: "Pos B" })).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Nama ini sudah dipakai pos lain",
    });
  });

  it("depo hanya disimpan di pos farmasi dan harus lokasi farmasi yang aktif", async () => {
    dal.ubahPos.mockResolvedValue(true);
    palsu.listLocationsByType.mockResolvedValue([{ id: "d-1", kode: "RJ", nama: "Depo Rawat Jalan" }]);
    const ubah = (depoIds: string[]) => service.ubahPos("pos-1", { expectedVersion: 0, depoIds });

    await ubah(["d-1"]);
    expect(dal.gantiDepoPos).not.toHaveBeenCalled();
    dal.findPos.mockResolvedValue({ ...pos("pos-1", 0), layanan: "Farmasi" });
    await ubah(["d-1"]);
    await ubah([]);
    expect(dal.gantiDepoPos.mock.calls.map(([, ids]) => ids)).toEqual([["d-1"], []]);
    await expect(ubah(["d-lain"])).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("pos yang masih punya loket tidak bisa dihapus", async () => {
    await expect(service.hapusPos("pos-1", 0)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(dal.hapusPos).not.toHaveBeenCalled();
  });
});

describe("loket", () => {
  it("loket baru masuk urutan terakhir di posnya", async () => {
    dal.createLoket.mockResolvedValue(loket("l-c", "C", 5));
    await service.buatLoket("pos-1", { nama: "Loket 3", terimaNomor: true });
    expect(dal.createLoket).toHaveBeenCalledWith(expect.objectContaining({ huruf: "C", urutan: 5, posId: "pos-1" }), {});
  });

  it("huruf milik loket lain ditukar lewat huruf kosong", async () => {
    dal.findPemilikHuruf.mockResolvedValue(loket("l-b", "B"));
    await service.ubahLoket("l-a", { expectedVersion: 0, huruf: "B" });
    expect(dal.gantiHuruf.mock.calls).toEqual([
      ["l-b", "C", {}],
      ["l-b", "A", {}],
    ]);
  });

  it("huruf yang tidak berubah tidak menyentuh loket lain", async () => {
    await service.ubahLoket("l-a", { expectedVersion: 0, huruf: "A", nama: "Loket Utama" });
    expect(dal.findPemilikHuruf).not.toHaveBeenCalled();
    expect(dal.gantiHuruf).not.toHaveBeenCalled();
  });

  it("loket farmasi menolak huruf nomor", async () => {
    dal.findPos.mockResolvedValue({ ...pos("pos-f", 0), layanan: "Farmasi" });
    dal.findLoket.mockResolvedValue(loket("l-f", null, 0, "Farmasi"));
    const ditolak = { code: "VALIDATION" };
    await expect(service.buatLoket("pos-f", { nama: "Loket farmasi 1", huruf: "C", terimaNomor: true })).rejects.toMatchObject(ditolak);
    await expect(service.ubahLoket("l-f", { expectedVersion: 0, huruf: "C" })).rejects.toMatchObject(ditolak);
    expect(dal.createLoket).not.toHaveBeenCalled();
    expect(dal.ubahLoket).not.toHaveBeenCalled();
  });

  it("versi basi ditolak sebelum hurufnya selesai ditukar", async () => {
    dal.findPemilikHuruf.mockResolvedValue(loket("l-b", "B"));
    dal.ubahLoket.mockResolvedValue(false);
    await expect(service.ubahLoket("l-a", { expectedVersion: 0, huruf: "B" })).rejects.toMatchObject({
      code: "CONFLICT_VERSION",
    });
    expect(dal.gantiHuruf).toHaveBeenCalledTimes(1);
  });
});

describe("poli", () => {
  it.each([
    ["baru diisi → task yang tertahan dikirim", null, "INT", 1],
    ["diganti → tidak ada yang dilepas", "INT", "IPD", 0],
    ["tetap kosong → tetap tertahan", null, null, 0],
  ])("kode BPJS %s", async (_, lama, baru, kali) => {
    dal.findPoli.mockResolvedValue({ id: "poli-1", kodeBpjs: lama, location: { nama: "Interna" } });
    dal.ubahPoli.mockResolvedValue(true);
    await service.ubahPoli("poli-1", { expectedVersion: 0, kodeBpjs: baru });
    expect(palsu.lepasTertahanPoli).toHaveBeenCalledTimes(kali);
  });

  it("calon poli = poliklinik yang belum terdaftar", async () => {
    dal.listPoli.mockResolvedValue([{ locationId: "ruang-1" }]);
    palsu.listLocationsByType.mockResolvedValue([
      { id: "ruang-1", nama: "Poli Jantung" },
      { id: "ruang-2", nama: "Poli Mata" },
    ]);
    await expect(service.listCalonPoli()).resolves.toEqual([{ locationId: "ruang-2", nama: "Poli Mata" }]);
  });
});
