import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { CatatanKlinisInput, LanjutanKlinisInput } from "@/lib/schemas/farmasi/klinis";

const m = vi.hoisted(() => ({
  dal: {
    listByKunjungan: vi.fn(), listEfekPasien: vi.fn(), cari: vi.fn(), kunci: vi.fn(), buat: vi.fn(), hapus: vi.fn(), cariLanjutan: vi.fn(), buatLanjutan: vi.fn(), hapusLanjutan: vi.fn(),
  },
  cppt: { create: vi.fn(), softDelete: vi.fn() },
  alergi: { createItem: vi.fn(), getHeader: vi.fn(), upsertHeader: vi.fn(), softDeleteItem: vi.fn() },
  kunjungan: vi.fn(),
  lab: vi.fn(),
  vital: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({ transaction: async (jalan: (tx: object) => unknown) => jalan({}) }));
vi.mock("@/lib/dal/farmasi/klinisDal", () => m.dal);
vi.mock("@/lib/dal/alergi/kamusObatDal", () => ({ listObatBernama: async () => [] }));
vi.mock("@/lib/dal/farmasi/hasilPantauDal", () => ({ listHasilLab: m.lab, pengukuranTerbaru: m.vital, spesimenTes: async () => new Map() }));
vi.mock("@/lib/dal/cppt/cpptDal", () => m.cppt);
vi.mock("@/lib/dal/asesmenMedis/asesmenAlergiDal", () => m.alergi);
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: m.kunjungan }));
vi.mock("@/lib/dal/resep/resepDal", () => ({
  findById: async () => ({ kunjunganId: "k1", deletedAt: null }),
  listByKunjungan: async () => [
    { status: "Selesai", items: [{ id: "0199c3a0-0000-7000-8000-000000000001", namaObat: "Amoksisilin 500 mg" }] },
    { status: "Dibatalkan", items: [{ id: "0199c3a0-0000-7000-8000-000000000002", namaObat: "Warfarin 2 mg" }] },
  ],
}));
vi.mock("@/lib/services/actorName", () => ({ muatPencatat: async () => ({ nama: "apt. Sari", profesi: "Apoteker" }) }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({
  listDokterKunjungan: async () => [],
  pastikanDokter: async (pegawaiId: string) => ({ pegawaiId, nama: "dr. Budi" }),
}));

import { makeKlinisService } from "./klinisService";

const OBAT = "0199c3a0-0000-7000-8000-000000000001";
const OBAT_BATAL = "0199c3a0-0000-7000-8000-000000000002";
const KINI = new Date("2026-12-26T03:00:00.000Z");
const sari = { userId: "u1", pegawaiId: "p1", roles: ["Apoteker"] } as unknown as Actor;
const lain = { ...sari, userId: "u2" } as Actor;
const layanan = makeKlinisService({ kini: () => KINI });

const DIRAWAT = { id: "k1", unit: "RawatInap", status: "InService", lockedAt: null, waktuKunjungan: new Date("2026-12-25T00:00:00.000Z") };
const PULANG = { ...DIRAWAT, status: "Completed", lockedAt: KINI };

const efek = (perubahan: object = {}) => CatatanKlinisInput.parse({
  jenis: "EfekSamping", obat: [{ resepItemId: OBAT }], waktu: "2026-12-26T01:00:00.000Z", gejala: ["ruam"], serius: [], tindakan: "Dihentikan", kesudahan: "Belum sembuh",
  alergi: null, kausalitas: null, naranjo: {}, ...perubahan,
});
const masalah = (obat: object[] = [{ resepItemId: OBAT }]) => CatatanKlinisInput.parse({
  jenis: "Masalah", obat, kategori: "Dosis terlalu tinggi", uraian: "eGFR 25", rekomendasi: "Turunkan dosis", dokterId: OBAT,
});
const hasil = (perubahan: object = {}) => LanjutanKlinisInput.parse({
  jenis: "Hasil", waktu: "2026-12-26T02:00:00.000Z", nilai: [{ parameter: "p1", nilai: "5,8" }], penilaian: "Belum tercapai", ...perubahan,
});

const baris = (jenis: string, isi: object, perubahan: object = {}) => ({
  id: "c1", kunjunganId: "k1", jenis, obat: [{ resepItemId: OBAT, nama: "Amoksisilin 500 mg" }], isi, cpptId: "cppt1", alergiIds: [], oleh: "apt. Sari",
  authorUserId: "u1", createdAt: KINI, deletedAt: null, lanjutan: [], ...perubahan,
});
const PANTAU = { tujuan: "Kalium normal", parameter: [{ id: "p1", nama: "Kalium", satuan: "mmol/L", bawah: 3.5, atas: 5, frekuensi: "Harian" }] };

beforeEach(() => {
  vi.resetAllMocks();
  m.kunjungan.mockResolvedValue(DIRAWAT);
  m.cppt.create.mockResolvedValue({ id: "cppt1" });
  m.alergi.createItem.mockResolvedValue({ id: "a1" });
  m.dal.buat.mockResolvedValue({ id: "c1" });
  m.dal.cari.mockResolvedValue(baris("EfekSamping", { waktu: "2026-12-26T01:00:00.000Z" }));
  m.dal.hapusLanjutan.mockResolvedValue(1);
  m.lab.mockResolvedValue([]);
  m.vital.mockResolvedValue([]);
});

describe("hasil terakhir pasien", () => {
  const SAMPEL = new Date("2026-12-26T01:00:00.000Z");
  const order = (nilai: string, perubahan: object = {}) => ({
    jenis: "Laboratorium", createdAt: SAMPEL, diterimaAt: null, results: [{ values: [{ nama: "Kalium (K)", satuan: "mEq/L", nilai, kategori: "Kimia Klinik", labTestId: null }] }], ...perubahan,
  });

  beforeEach(() => m.dal.cari.mockResolvedValue(baris("Pemantauan", PANTAU)));

  it("order tanpa hasil sah dilewati, POCT disebut asalnya", async () => {
    m.lab.mockResolvedValue([order("6.1", { results: [] })]);
    expect((await layanan.hasilTerbaru("r1", "c1")).hasil).toEqual([]);
    m.lab.mockResolvedValue([order("5.8", { jenis: "POCT" })]);
    expect((await layanan.hasilTerbaru("r1", "c1")).hasil).toMatchObject([{ parameter: "p1", asal: "POCT", nilai: "5.8", satuanSama: true }]);
  });

  it("asal nilai ditentukan server saat disimpan", async () => {
    m.lab.mockResolvedValue([order("5.8")]);
    await layanan.lanjut("r1", "c1", hasil(), sari);
    expect(m.dal.buatLanjutan.mock.calls[0][0].isi.nilai).toEqual([{ parameter: "p1", nilai: "5,8", asal: "Lab", diperiksa: SAMPEL.toISOString() }]);
  });

  it("catatan selain pemantauan ditolak", async () => {
    m.dal.cari.mockResolvedValue(baris("EfekSamping", { waktu: SAMPEL.toISOString() }));
    await expect(layanan.hasilTerbaru("r1", "c1")).rejects.toThrow("bukan pemantauan");
  });
});

describe("mencatat", () => {
  it("masalah ditulis ke CPPT dan menunggu verifikasi dokter di rawat inap", async () => {
    await layanan.buat("r1", masalah(), sari);
    expect(m.cppt.create.mock.calls[0][0]).toMatchObject({ planning: "Turunkan dosis", penulis: "apt. Sari", profesi: "Apoteker", verified: false });
    expect(m.dal.buat.mock.calls[0][0]).toMatchObject({ cpptId: "cppt1", isi: { dokter: "dr. Budi" }, obat: [{ nama: "Amoksisilin 500 mg" }] });
  });

  it("menolak obat dari resep yang dibatalkan", async () => {
    await expect(layanan.buat("r1", masalah([{ resepItemId: OBAT_BATAL }]), sari)).rejects.toThrow("tidak lagi ada di resep");
  });

  it("reaksi alergi masuk daftar alergi dan membatalkan pernyataan tanpa alergi", async () => {
    m.alergi.getHeader.mockResolvedValue({ nka: true });
    await layanan.buat("r1", efek({ alergi: "Berat" }), sari);
    expect(m.alergi.createItem.mock.calls[0][0]).toMatchObject({ allergen: "Amoksisilin 500 mg", severity: "Berat", reactions: ["ruam"] });
    expect(m.alergi.upsertHeader.mock.calls[0][1]).toMatchObject({ nka: false });
    expect(m.dal.buat.mock.calls[0][0]).toMatchObject({ alergiIds: ["a1"] });
  });

  it("efek samping sesudah pasien pulang tersimpan tanpa menulis CPPT", async () => {
    m.kunjungan.mockResolvedValue(PULANG);
    await layanan.buat("r1", efek(), sari);
    expect(m.cppt.create).not.toHaveBeenCalled();
    expect(m.dal.buat.mock.calls[0][0]).toMatchObject({ cpptId: null });
    await expect(layanan.buat("r1", masalah(), sari)).rejects.toThrow("terkunci");
  });

  it("kiriman ulang tidak mencatat dua kali", async () => {
    await layanan.buat("r1", efek(), sari, "c1");
    expect(m.dal.buat).not.toHaveBeenCalled();
  });

  it("menolak efek samping yang belum terjadi", async () => {
    await expect(layanan.buat("r1", efek({ waktu: "2026-12-27T01:00:00.000Z" }), sari)).rejects.toThrow("belum terjadi");
  });
});

describe("tindak lanjut", () => {
  beforeEach(() => m.dal.cari.mockResolvedValue(baris("Pemantauan", PANTAU)));

  it("hasil tanpa rekomendasi tidak menulis CPPT, dengan rekomendasi menulis", async () => {
    await layanan.lanjut("r1", "c1", hasil(), sari);
    expect(m.cppt.create).not.toHaveBeenCalled();
    await layanan.lanjut("r1", "c1", hasil({ rekomendasi: "Hentikan KCl" }), sari);
    expect(m.dal.buatLanjutan.mock.calls[1][0]).toMatchObject({ jenis: "Hasil", cpptId: "cppt1" });
  });

  it.each([
    ["parameter asing", hasil({ nilai: [{ parameter: "p9", nilai: "1" }] }), "bukan parameter"],
    ["parameter kembar", hasil({ nilai: [{ parameter: "p1", nilai: "1" }, { parameter: "p1", nilai: "2" }] }), "bukan parameter"],
    ["jenis lain", LanjutanKlinisInput.parse({ jenis: "Pelaporan", waktu: KINI.toISOString(), jalur: "e-MESO" }), "tidak berlaku"],
    ["sebelum pasien datang", hasil({ waktu: "2026-12-24T02:00:00.000Z" }), "sebelum pasien datang"],
  ])("menolak %s", async (_, isi, pesan) => {
    await expect(layanan.lanjut("r1", "c1", isi, sari)).rejects.toThrow(pesan);
    expect(m.dal.buatLanjutan).not.toHaveBeenCalled();
  });

  it("pemantauan yang sudah diakhiri tidak menerima hasil lagi", async () => {
    m.dal.cari.mockResolvedValue(baris("Pemantauan", PANTAU, { lanjutan: [{ id: "l1", jenis: "Selesai", waktu: KINI, oleh: "apt. Sari", authorUserId: "u1", isi: { catatan: "pulang" } }] }));
    await expect(layanan.lanjut("r1", "c1", hasil(), sari)).rejects.toThrow("sudah diakhiri");
  });
});

describe("menghapus", () => {
  const alasan = { alasan: "salah pasien" };

  it("hanya penulisnya, sekaligus CPPT dan alergi yang dibuatnya", async () => {
    m.dal.cari.mockResolvedValue(baris("EfekSamping", { waktu: KINI.toISOString() }, { alergiIds: ["a1"] }));
    await expect(layanan.hapus("r1", "c1", alasan, lain)).rejects.toThrow("oleh penulisnya");
    await layanan.hapus("r1", "c1", alasan, sari);
    expect(m.alergi.softDeleteItem.mock.calls[0][0]).toBe("a1");
    expect(m.cppt.softDelete.mock.calls[0][0]).toBe("cppt1");
    expect(m.dal.hapus.mock.calls[0][1]).toMatchObject({ alasanHapus: "salah pasien", deletedOleh: "apt. Sari" });
  });

  it("menolak catatan yang sudah punya tindak lanjut", async () => {
    m.dal.cari.mockResolvedValue(baris("Masalah", {}, { lanjutan: [{ id: "l1", jenis: "Tanggapan", waktu: KINI, oleh: "x", authorUserId: "u1", cpptId: null, isi: {} }] }));
    await expect(layanan.hapus("r1", "c1", alasan, sari)).rejects.toThrow("sudah punya tindak lanjut");
    await expect(layanan.hapusLanjutan("r1", "c1", "l1", alasan, lain)).rejects.toThrow("oleh penulisnya");
    await expect(layanan.hapusLanjutan("r1", "c1", "l1", alasan, sari)).resolves.toMatchObject({ id: "c1" });
  });
});
