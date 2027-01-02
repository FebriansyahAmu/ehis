import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { SimpanRencanaInput, TetapkanRencanaInput } from "@/lib/schemas/intensif/rencanaPantau";

const palsu = vi.hoisted(() => ({
  kunjungan: vi.fn(), ruangan: vi.fn(), listRencana: vi.fn(), listOksigen: vi.fn(), buat: vi.fn(), cari: vi.fn(), dokterSendiri: vi.fn(), petugasAktif: vi.fn(), kunci: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (jalankan: (tx: object) => unknown) => jalankan({}) }));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({ kunjungan: palsu.kunjungan, ruangan: palsu.ruangan }));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({ listAsalIgd: async () => [] }));
vi.mock("@/lib/dal/intensif/rencanaPantauDal", () => ({
  listRencana: palsu.listRencana, listOksigen: palsu.listOksigen, buat: palsu.buat, cari: palsu.cari,
}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ kunci: palsu.kunci }));
vi.mock("@/lib/dal/petugasKedua/petugasKeduaDal", () => ({ findAktif: palsu.petugasAktif }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Petugas Login" }));
vi.mock("@/lib/services/intensif/dokterPemutus", () => ({ makeDokterPemutus: () => ({ sendiri: palsu.dokterSendiri }) }));

import { rencanaPantauService } from "./rencanaPantauService";

const KINI = new Date("2027-01-02T03:00:00.000Z");
const MASUK = new Date("2027-01-01T03:00:00.000Z");
const AKTOR = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const LAMA = "11111111-1111-4111-8111-111111111111";

const tersimpan = (isi: object = {}) => ({
  id: LAMA, kunjunganId: "ri", aksi: "Tetapkan", menggantikanId: null, jedaMenit: 120, jedaPerawatMenit: null, mapMin: 65, mapMaks: null, rassMin: -2, rassMaks: 0,
  spo2Min: null, spo2Maks: null, tidalMin: null, tidalMaks: 8, dorongMaks: 15, catatan: "Pantau urine", alasan: null, ruanganNama: "ICU", dokter: "dr. Budi", dokterPegawaiId: "d1", petugas: "dr. Budi",
  authorUserId: "u9", authorPegawaiId: "d1", createdAt: new Date("2027-01-01T05:00:00.000Z"), ...isi,
});

beforeEach(() => {
  Object.values(palsu).forEach((f) => f.mockReset());
  palsu.kunjungan.mockResolvedValue({ id: "ri", ruanganId: "icu", kelas: "ICU", dilayaniAt: MASUK, waktuKunjungan: MASUK, mutasi: [] });
  palsu.ruangan.mockResolvedValue({ id: "icu", nama: "ICU Lantai 2", locationType: "ICU" });
  palsu.listRencana.mockResolvedValue([]);
  palsu.listOksigen.mockResolvedValue([]);
  palsu.buat.mockImplementation(async (data: object) => ({ ...tersimpan(), ...data }));
  palsu.cari.mockResolvedValue(null);
  palsu.dokterSendiri.mockResolvedValue({ pegawaiId: "p1", nama: "dr. Rina" });
  palsu.petugasAktif.mockResolvedValue({ id: "p1" });
});

const kirim = (input: SimpanRencanaInput) => rencanaPantauService.simpan("ri", input, AKTOR, "permintaan", { now: () => KINI });
const yangDibuat = () => palsu.buat.mock.calls[0][0];
const TETAPKAN: TetapkanRencanaInput = {
  aksi: "Tetapkan", menggantikan: null, jedaMenit: 30, sasaran: { map: { min: 65, maks: null }, rass: null, spo2: { min: 92, maks: 96 }, tidal: null, dorong: { min: null, maks: 14 } }, catatan: "",
};
const PERCEPAT: SimpanRencanaInput = { aksi: "Percepat", menggantikan: LAMA, jedaMenit: 15, alasan: "Tekanan turun" };

describe("dokter menetapkan rencana", () => {
  it("nama dokter dan petugasnya dari akun, jeda perawat kembali kosong", async () => {
    palsu.listRencana.mockResolvedValue([tersimpan({ aksi: "Percepat", jedaPerawatMenit: 15 })]);
    await kirim({ ...TETAPKAN, menggantikan: LAMA });
    expect(yangDibuat()).toMatchObject({
      id: "permintaan", aksi: "Tetapkan", menggantikanId: LAMA, jedaMenit: 30, mapMin: 65, mapMaks: null, rassMin: null, spo2Min: 92, spo2Maks: 96, tidalMin: null, tidalMaks: null, dorongMaks: 14,
      dokter: "dr. Rina", dokterPegawaiId: "p1", petugas: "Petugas Login", ruanganNama: "ICU Lantai 2", catatan: null,
    });
    expect(yangDibuat()).not.toHaveProperty("jedaPerawatMenit");
    expect(palsu.kunci).toHaveBeenCalledOnce();
  });

  it("ditolak dari akun yang bukan dokter", async () => {
    palsu.dokterSendiri.mockResolvedValue(null);
    await expect(kirim(TETAPKAN)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(palsu.buat).not.toHaveBeenCalled();
  });

  it("sasaran SpO2 ditolak selama instruksi oksigennya berlaku", async () => {
    palsu.listOksigen.mockResolvedValue([{ kunjunganId: "ri", instruksi: { target: "94-98" }, instruksiAt: MASUK, berakhirAt: null, catatan: [] }]);
    await expect(kirim(TETAPKAN)).rejects.toMatchObject({ details: { fields: { spo2: expect.any(String) } } });
  });

  it("sasaran SpO2 yang sudah ada tidak hilang saat rencana diubah selama instruksi oksigen berlaku", async () => {
    palsu.listOksigen.mockResolvedValue([{ kunjunganId: "ri", instruksi: { target: "94-98" }, instruksiAt: MASUK, berakhirAt: null, catatan: [] }]);
    palsu.listRencana.mockResolvedValue([tersimpan({ spo2Min: 92, spo2Maks: 96 })]);
    await kirim({ ...TETAPKAN, menggantikan: LAMA, sasaran: { ...TETAPKAN.sasaran, spo2: null } });
    expect(yangDibuat()).toMatchObject({ mapMin: 65, spo2Min: 92, spo2Maks: 96 });
  });
});

describe("perawat mengubah jeda", () => {
  beforeEach(() => {
    palsu.dokterSendiri.mockResolvedValue(null);
    palsu.listRencana.mockResolvedValue([tersimpan()]);
  });

  it("menyalin bagian dokter dan hanya mengubah jedanya", async () => {
    await kirim(PERCEPAT);
    expect(yangDibuat()).toMatchObject({
      aksi: "Percepat", jedaMenit: 120, jedaPerawatMenit: 15, mapMin: 65, rassMin: -2, rassMaks: 0, tidalMaks: 8, dorongMaks: 15, dokter: "dr. Budi", dokterPegawaiId: "d1", catatan: "Pantau urine", alasan: "Tekanan turun",
    });
  });

  it("tidak bisa lebih jarang dari yang ditetapkan dokter", async () => {
    await expect(kirim({ ...PERCEPAT, jedaMenit: 120 })).rejects.toMatchObject({ details: { fields: { jedaMenit: "Pilih yang lebih sering dari 2 jam" } } });
  });

  it("yang sudah dipercepat hanya bisa dibuat lebih sering lagi", async () => {
    palsu.listRencana.mockResolvedValue([tersimpan({ aksi: "Percepat", jedaPerawatMenit: 30 })]);
    await expect(kirim({ ...PERCEPAT, jedaMenit: 60 })).rejects.toMatchObject({ details: { fields: { jedaMenit: "Pilih yang lebih sering dari 30 menit" } } });
    await kirim(PERCEPAT);
    expect(yangDibuat()).toMatchObject({ jedaMenit: 120, jedaPerawatMenit: 15 });
  });

  it("bisa mempercepat walaupun dokter belum menetapkan rencana", async () => {
    palsu.listRencana.mockResolvedValue([]);
    await kirim({ ...PERCEPAT, menggantikan: null, jedaMenit: 30 });
    expect(yangDibuat()).toMatchObject({ jedaMenit: null, jedaPerawatMenit: 30, dokter: null });
    await expect(kirim({ ...PERCEPAT, menggantikan: null, jedaMenit: 60 })).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("mengembalikan hanya bila sedang dipercepat", async () => {
    await expect(kirim({ aksi: "Kembalikan", menggantikan: LAMA, alasan: "Sudah stabil" })).rejects.toMatchObject({ code: "CONFLICT" });
    palsu.listRencana.mockResolvedValue([tersimpan({ aksi: "Percepat", jedaPerawatMenit: 15 })]);
    await kirim({ aksi: "Kembalikan", menggantikan: LAMA, alasan: "Sudah stabil" });
    expect(yangDibuat()).toMatchObject({ aksi: "Kembalikan", jedaMenit: 120, mapMin: 65 });
  });

  it("petugas yang bukan dokter atau perawat ditolak", async () => {
    palsu.petugasAktif.mockResolvedValue(null);
    await expect(kirim(PERCEPAT)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("menyimpan rencana", () => {
  it("ditolak bila rencananya sudah diganti petugas lain", async () => {
    palsu.listRencana.mockResolvedValue([tersimpan()]);
    await expect(kirim(TETAPKAN)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("jamnya diambil sesudah kunjungan dikunci, jadi rencana yang baru saja tersimpan ikut terlihat", async () => {
    const urutan: string[] = [];
    palsu.kunci.mockImplementation(async () => void urutan.push("kunci"));
    const now = () => {
      urutan.push("jam");
      return KINI;
    };
    await rencanaPantauService.simpan("ri", TETAPKAN, AKTOR, undefined, { now });
    expect(urutan).toEqual(["kunci", "jam"]);
  });

  it("rencana dari perawatan intensif sebelumnya tidak dianggap masih berlaku", async () => {
    const pindah = [
      { selesaiAt: new Date("2027-01-01T08:00:00.000Z"), dariKelas: "ICU", keKelas: "Kelas_1" },
      { selesaiAt: new Date("2027-01-01T20:00:00.000Z"), dariKelas: "Kelas_1", keKelas: "ICU" },
    ];
    palsu.kunjungan.mockResolvedValue({ id: "ri", ruanganId: "icu", kelas: "ICU", dilayaniAt: MASUK, waktuKunjungan: MASUK, mutasi: pindah });
    palsu.listRencana.mockResolvedValue([tersimpan()]);
    await kirim(TETAPKAN);
    expect(yangDibuat()).toMatchObject({ menggantikanId: null });
  });

  it("ditolak bila pasien tidak di ruang intensif", async () => {
    palsu.ruangan.mockResolvedValue({ id: "b", nama: "Melati", locationType: "Kelas_1" });
    await expect(kirim(TETAPKAN)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
  });

  it("kiriman yang diulang tidak tercatat dua kali", async () => {
    palsu.cari.mockResolvedValue(tersimpan({ id: "permintaan", authorUserId: "u1" }));
    expect(await kirim(TETAPKAN)).toMatchObject({ id: "permintaan" });
    expect(palsu.buat).not.toHaveBeenCalled();
  });
});
