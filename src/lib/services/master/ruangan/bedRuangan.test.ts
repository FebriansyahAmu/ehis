import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ menyimpanStok: vi.fn(async () => false) }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/inventory/stockDal", () => palsu);
vi.mock("@/lib/dal/ruanganDal", () => ({}));
vi.mock("@/lib/dal/bedAllocationDal", () => ({}));

import type { Actor } from "@/lib/auth/actor";
import type * as dalAsli from "@/lib/dal/ruanganDal";
import { CreateRuanganInput, UpdateRuanganInput, type BedInput } from "@/lib/schemas/ruangan";
import { makeRuanganService } from "@/lib/services/ruanganService";

const INDUK = "7b0f9f5e-6c1c-4f0e-9c55-0d9f3b1f1a11";
const [B1, B2] = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
const bed = (id: string, kode: string, nama = kode) => ({ id, kode, nama, status: "active" });
const MELATI = { id: "r-1", nama: "Melati", kode: "R1", locationType: "Rawat_Inap", active: true, version: 1, kapasitas: 4, beds: [bed(B1, "A1"), bed(B2, "A2")] };
const KEMBAR = Object.assign(new Error("P2002"), { code: "P2002" });

const catatan: string[] = [];
const catat = (nama: string, hasil: unknown = 1) => vi.fn<(...isian: unknown[]) => Promise<unknown>>(async () => {
  catatan.push(nama);
  return hasil;
});
const dal = {
  findOrg: vi.fn(async () => ({ id: INDUK })),
  findLocation: vi.fn(async () => MELATI),
  findBedByKode: vi.fn(async (): Promise<object[]> => []),
  createLocation: catat("ruangan", { id: "r-1" }),
  updateLocationWithVersion: catat("ruangan"),
  softDeleteBeds: catat("hapus"),
  lepasKodeBed: catat("lepas"),
  updateBed: catat("ubah"),
  createBeds: catat("tambah"),
};
const bedDipakai = vi.fn(async (): Promise<string[]> => []);
const ruanganDitempati = vi.fn(async () => false);
const layanan = makeRuanganService({ dal: dal as unknown as typeof dalAsli, alokasi: { bedDipakai, ruanganDitempati } });

const admin = { isSuperuser: true, permissions: new Set() } as unknown as Actor;
const penyunting = { isSuperuser: false, permissions: new Set(["master.ruangan:update"]) } as unknown as Actor;
const simpan = (beds: Partial<BedInput>[], actor = admin, ubahan: object = {}) =>
  layanan.updateRuangan("r-1", UpdateRuanganInput.parse({ expectedVersion: 1, beds, ...ubahan }), actor);

beforeEach(() => {
  catatan.length = 0;
  vi.clearAllMocks();
});

describe("ruangan dan bed disimpan sekaligus", () => {
  it("ruangan baru dikirim bersama semua bednya dalam satu penyimpanan", async () => {
    const isian = CreateRuanganInput.parse({ parentId: INDUK, nama: "Mawar", kode: "r2", locationType: "Rawat_Inap", kapasitas: 2, beds: [{ nama: "1", kode: "m1" }, { nama: "2", kode: "m2" }] });
    await layanan.createRuangan(isian, admin);
    expect(catatan).toEqual(["ruangan", "tambah"]);
    expect(dal.createBeds.mock.calls[0]?.[0]).toEqual([
      { locationId: "r-1", nama: "1", kode: "M1", status: "active" },
      { locationId: "r-1", nama: "2", kode: "M2", status: "active" },
    ]);
  });

  it("satu bed yang salah menahan semuanya, dan disebut barisnya", async () => {
    dal.findBedByKode.mockResolvedValueOnce([{ kode: "C3", location: { nama: "ICU" } }]);
    await expect(simpan([bed(B1, "A1") as BedInput, { nama: "Bed 3", kode: "C3" }])).rejects.toMatchObject({
      code: "VALIDATION",
      details: { fields: { "beds.1.kode": "Kode C3 sudah dipakai di ICU." } },
    });
    await expect(simpan([{ nama: "1", kode: "x" }, { nama: "2", kode: "X" }])).rejects.toMatchObject({ details: { fields: { "beds.1.kode": expect.stringContaining("di daftar ini") } } });
    await expect(simpan([bed(B1, "A1") as BedInput, bed(B2, "A2") as BedInput], admin, { kapasitas: 1 })).rejects.toMatchObject({ details: { fields: { kapasitas: expect.stringContaining("paling sedikit 2") } } });
    expect(catatan).toEqual([]);
  });

  it("kode dua bed bisa ditukar, dan hanya bed yang berubah yang ditulis", async () => {
    await simpan([bed(B1, "A2", "A1") as BedInput, bed(B2, "A1", "A2") as BedInput]);
    expect(catatan).toEqual(["ruangan", "lepas", "ubah", "ubah"]);
    catatan.length = 0;
    await simpan([bed(B1, "A1") as BedInput, bed(B2, "A2", "Bed 2") as BedInput]);
    expect(catatan).toEqual(["ruangan", "ubah"]);
  });

  it("bed yang sedang dipakai pasien tidak bisa dihapus", async () => {
    bedDipakai.mockResolvedValueOnce([B2]);
    await expect(simpan([bed(B1, "A1") as BedInput])).rejects.toMatchObject({ code: "FORBIDDEN_STATE", details: { fields: { beds: expect.stringContaining("A2 (A2) sedang dipakai") } } });
    expect(catatan).not.toContain("hapus");
    await simpan([bed(B1, "A1") as BedInput]);
    expect(catatan).toContain("hapus");
  });

  it("menambah dan menghapus bed tetap perlu izinnya masing-masing", async () => {
    await expect(simpan([bed(B1, "A1", "Bed 1") as BedInput, bed(B2, "A2") as BedInput], penyunting)).resolves.toBeDefined();
    await expect(simpan([bed(B1, "A1") as BedInput], penyunting)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(simpan([bed(B1, "A1") as BedInput, bed(B2, "A2") as BedInput, { nama: "3", kode: "A3" }], penyunting)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("bed milik ruangan lain ditolak, dan daftar yang tidak dikirim tidak diubah", async () => {
    await expect(simpan([bed("33333333-3333-4333-8333-333333333333", "Z1") as BedInput])).rejects.toMatchObject({ code: "VALIDATION" });
    catatan.length = 0;
    await layanan.updateRuangan("r-1", UpdateRuanganInput.parse({ expectedVersion: 1, nama: "Melati 2" }), admin);
    expect(catatan).toEqual(["ruangan"]);
  });

  it("jenis ruangan baru bisa diganti setelah pasien dan reservasi bednya tidak ada", async () => {
    const jadiIcu = () => layanan.updateRuangan("r-1", UpdateRuanganInput.parse({ expectedVersion: 1, locationType: "ICU" }), admin);
    const ditolak = { code: "FORBIDDEN_STATE", details: { fields: { locationType: expect.stringContaining("masih ada pasien") } } };
    ruanganDitempati.mockResolvedValueOnce(true);
    await expect(jadiIcu()).rejects.toMatchObject(ditolak);
    bedDipakai.mockResolvedValueOnce([B1]);
    await expect(jadiIcu()).rejects.toMatchObject(ditolak);
    expect(catatan).not.toContain("ruangan");
    await jadiIcu();
    expect(catatan).toContain("ruangan");
  });

  it("nama ruangan yang sedang ditempati tetap bisa diubah", async () => {
    ruanganDitempati.mockResolvedValue(true);
    await layanan.updateRuangan("r-1", UpdateRuanganInput.parse({ expectedVersion: 1, nama: "Melati 2", locationType: "Rawat_Inap" }), admin);
    expect(catatan).toEqual(["ruangan"]);
    ruanganDitempati.mockResolvedValue(false);
  });

  it("kode yang direbut ruangan lain pada saat bersamaan menjadi pesan yang jelas", async () => {
    dal.createBeds.mockRejectedValueOnce(KEMBAR);
    await expect(simpan([bed(B1, "A1") as BedInput, bed(B2, "A2") as BedInput, { nama: "3", kode: "A3" }])).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("baru saja dipakai") });
    dal.updateLocationWithVersion.mockRejectedValueOnce(KEMBAR);
    await expect(simpan([], admin, { kode: "R9" })).rejects.toMatchObject({ code: "CONFLICT", details: { fields: { kode: expect.stringContaining("ruangan lain") } } });
  });
});
