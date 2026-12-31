import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

vi.mock("@/lib/dal/intensif/kriteriaIntensifDal", () => ({}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/dal/pegawaiDal", () => ({}));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({ cariDpjp: vi.fn(), pastikanDokter: vi.fn() }));
vi.mock("./dataPasienService", () => ({ dataPasienService: {} }));

import type { Kriteria } from "@/lib/intensif/kriteria/kriteria";
import type { SimpanPenilaianInput } from "@/lib/schemas/intensif/penilaian";
import { makePenilaianIntensifService } from "./penilaianIntensifService";

const KINI = new Date("2026-12-31T04:00:00.000Z");
const MASUK_RS = new Date("2026-12-28T02:00:00.000Z");
const PINDAH = new Date("2026-12-30T09:00:00.000Z");
const PERAWAT = { userId: "u-rina", pegawaiId: "p-rina" } as Actor;
const DOKTER = { userId: "u-hendra", pegawaiId: "p-hendra" } as Actor;
const DOKTER_LAIN = { userId: "u-budi", pegawaiId: "p-budi" } as Actor;
const NAMA: Record<string, string> = { "p-hendra": "dr. Hendra, Sp.An", "p-budi": "dr. Budi, Sp.JP" };

const napas: Kriteria = { id: "napas", kelompok: "Napas", teks: "Laju napas", sumber: "UHWI", batas: { banding: "luar", parameter: "lajuNapas", nilai: 8, sampai: 30 } };
const irama: Kriteria = { id: "irama", kelompok: "Sirkulasi", teks: "Gangguan irama", sumber: "", batas: null };
const baris = {
  id: "k1", jenisRuangan: "ICU", versi: 2, status: "Berlaku", masuk: [napas, irama], keluar: [irama], nomorSk: "12/DIR", tanggalSk: KINI, penyusun: "Tim",
  berlakuAt: KINI, berlakuOleh: "Admin", digantikanAt: null, diubahOleh: "Admin", updatedAt: KINI, version: 1,
};

const dal = { kunjungan: vi.fn(), ruangan: vi.fn(), daftar: vi.fn(), cari: vi.fn(), buat: vi.fn(), konfirmasi: vi.fn() };
const listAsalIgd = vi.fn();
const cariStatus = vi.fn();
const muat = vi.fn();
const dokterDipilih = vi.fn(async (pegawaiId: string) => ({ pegawaiId, nama: NAMA[pegawaiId] }));
const layanan = makePenilaianIntensifService({
  dal: dal as never,
  rawat: { listAsalIgd } as never,
  kriteria: { cariStatus } as never,
  dataPasien: { muat } as never,
  dokterAktif: (async (pegawaiId: string) => (NAMA[pegawaiId] ? { pegawaiId, nama: NAMA[pegawaiId], spesialistik: null } : null)) as never,
  dokterDipilih: dokterDipilih as never,
  namaPetugas: async ({ pegawaiId }) => NAMA[pegawaiId ?? ""] ?? "Ns. Rina",
});

async function isian(isi: Partial<SimpanPenilaianInput> = {}): Promise<SimpanPenilaianInput> {
  const { bahan } = await layanan.state("k", PERAWAT, KINI);
  return { arah: "Masuk", sidik: bahan!.sidik, terpenuhi: ["napas"], memenuhi: true, prioritas: 1, alasan: "", dokterPegawaiId: "p-hendra", ...isi };
}

beforeEach(() => {
  [...Object.values(dal), listAsalIgd, cariStatus, muat].forEach((f) => f.mockReset());
  listAsalIgd.mockResolvedValue([]);
  dokterDipilih.mockClear();
  dal.kunjungan.mockResolvedValue({ id: "k", patientId: "p", ruanganId: "r", dilayaniAt: MASUK_RS, waktuKunjungan: MASUK_RS, kelas: "ICU", mutasi: [{ id: "m1", selesaiAt: PINDAH, dariKelas: "Kelas_2", keKelas: "ICU" }] });
  dal.ruangan.mockResolvedValue({ id: "r", nama: "ICU Dewasa", locationType: "ICU" });
  dal.daftar.mockResolvedValue([]);
  dal.cari.mockResolvedValue(null);
  dal.buat.mockImplementation(async (data: object) => ({ ...data, id: "n1" }));
  cariStatus.mockImplementation(async (_jenis: string, status: string) => (status === "Berlaku" ? baris : null));
  muat.mockResolvedValue({ lajuNapas: { nilai: 34, teks: "34 x/menit", waktu: "2026-12-31T03:00:00.000Z", asal: "Tanda vital" } });
});

describe("penilaian intensif", () => {
  it("menyertakan jam pasien masuk ke jenis ruangan ini", async () => {
    expect((await layanan.state("k", PERAWAT, KINI)).tempat).toEqual({ nama: "ICU Dewasa", jenis: "ICU", masukAt: PINDAH.toISOString(), mutasiId: "m1" });
  });

  it("membaca data dan penilaian sejak pasien masuk dari IGD", async () => {
    dal.kunjungan.mockResolvedValue({ id: "k", patientId: "p", ruanganId: "r", dilayaniAt: KINI, waktuKunjungan: KINI, kelas: "ICU", mutasi: [] });
    listAsalIgd.mockResolvedValue([{ ranapId: "k", igd: { id: "igd", dilayaniAt: PINDAH, waktuKunjungan: PINDAH, akhirRawat: KINI, ventilasi: [], mutasi: [{ id: "m-igd", selesaiAt: PINDAH, dariKelas: null, keKelas: "ICU" }] } }]);
    expect((await layanan.state("k", PERAWAT, KINI)).tempat).toMatchObject({ masukAt: PINDAH.toISOString(), mutasiId: "m-igd" });
    expect(dal.daftar).toHaveBeenCalledWith(["k", "igd"]);
    expect(muat).toHaveBeenCalledWith({ kunjunganIds: ["k", "igd"], patientId: "p" }, KINI);
  });

  it("memakai kriteria yang berlaku, dan draf hanya bila belum ada yang berlaku", async () => {
    expect((await layanan.state("k", PERAWAT, KINI)).bahan?.kriteria.status).toBe("Berlaku");
    cariStatus.mockImplementation(async (_jenis: string, status: string) => (status === "Draf" ? { ...baris, status, versi: null } : null));
    expect((await layanan.state("k", PERAWAT, KINI)).bahan?.kriteria.status).toBe("Draf");
  });

  it("tidak menilai pasien yang tidak berada di ruangan intensif", async () => {
    const input = await isian();
    dal.ruangan.mockResolvedValue({ id: "m", nama: "Melati", locationType: "Kelas_1" });
    expect(await layanan.state("k", PERAWAT, KINI)).toMatchObject({ tempat: null, bahan: null });
    await expect(layanan.simpan("k", input, PERAWAT, undefined, KINI)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
  });

  it("menyimpan salinan kriteria beserta data pasien saat itu", async () => {
    await layanan.simpan("k", await isian(), PERAWAT, "id-1", KINI);
    expect(dal.buat).toHaveBeenCalledWith(expect.objectContaining({
      id: "id-1", kriteriaVersi: 2, nomorSk: "12/DIR", prioritas: 1, penilai: "Ns. Rina", dokter: "dr. Hendra, Sp.An", disetujuiAt: null,
      butir: [
        { id: "napas", kelompok: "Napas", teks: "Laju napas", batas: "Laju napas < 8 atau > 30 x/menit", data: { teks: "34 x/menit", waktu: "2026-12-31T03:00:00.000Z", asal: "Tanda vital" }, usulan: "terpenuhi", terpenuhi: true },
        { id: "irama", kelompok: "Sirkulasi", teks: "Gangguan irama", batas: null, data: null, usulan: null, terpenuhi: false },
      ],
    }));
  });

  it("dokter yang menilai langsung menjadi penyetujunya, walaupun mengirim nama lain", async () => {
    await layanan.simpan("k", await isian({ dokterPegawaiId: "p-budi" }), DOKTER, undefined, KINI);
    expect(dal.buat).toHaveBeenCalledWith(expect.objectContaining({ dokterPegawaiId: "p-hendra", disetujuiAt: KINI, disetujuiUserId: "u-hendra" }));
    expect(dokterDipilih).not.toHaveBeenCalled();
  });

  it("meminta dokter, prioritas, dan alasan bila diperlukan", async () => {
    const tolak = async (isi: Partial<SimpanPenilaianInput>, medan: string) =>
      expect(layanan.simpan("k", await isian(isi), PERAWAT, undefined, KINI)).rejects.toMatchObject({ details: { fields: { [medan]: expect.any(String) } } });
    await tolak({ dokterPegawaiId: null }, "dokterPegawaiId");
    await tolak({ prioritas: null }, "prioritas");
    await tolak({ terpenuhi: [] }, "alasan");
    await tolak({ memenuhi: false }, "alasan");
    await tolak({ arah: "Keluar", terpenuhi: [], memenuhi: true }, "alasan");
  });

  it("prioritas tidak disimpan bila pasiennya tidak memerlukan ruangan ini", async () => {
    await layanan.simpan("k", await isian({ terpenuhi: [], memenuhi: false, prioritas: 2 }), PERAWAT, undefined, KINI);
    expect(dal.buat).toHaveBeenCalledWith(expect.objectContaining({ prioritas: null, memenuhi: false }));
  });

  it("menolak penilaian yang dibuat dari data lama atau kriteria yang tidak dikenal", async () => {
    const lama = await isian();
    muat.mockResolvedValue({ lajuNapas: { nilai: 18, teks: "18 x/menit", waktu: "2026-12-31T03:55:00.000Z", asal: "Tanda vital" } });
    await expect(layanan.simpan("k", lama, PERAWAT, undefined, KINI)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(layanan.simpan("k", await isian({ terpenuhi: ["asing"] }), PERAWAT, undefined, KINI)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(dal.buat).not.toHaveBeenCalled();
  });

  it("kiriman yang diulang tidak membuat penilaian kedua", async () => {
    const tersimpan = { id: "id-1", authorUserId: "u-rina", createdAt: KINI, disetujuiAt: null };
    dal.cari.mockResolvedValue(tersimpan);
    expect((await layanan.simpan("k", await isian({ sidik: "0".repeat(64) }), PERAWAT, "id-1", KINI)).id).toBe("id-1");
    expect(dal.buat).not.toHaveBeenCalled();
  });

  it("hanya dokter yang disebut yang bisa mengonfirmasi, dan hanya satu kali", async () => {
    const menunggu = { id: "n1", dokter: "dr. Hendra, Sp.An", dokterPegawaiId: "p-hendra", createdAt: KINI, disetujuiAt: null as Date | null };
    dal.cari.mockResolvedValue(menunggu);
    await expect(layanan.konfirmasi("k", "n1", DOKTER_LAIN, KINI)).rejects.toThrow("dr. Hendra, Sp.An");
    await layanan.konfirmasi("k", "n1", DOKTER, KINI);
    expect(dal.konfirmasi).toHaveBeenCalledWith("n1", KINI, "u-hendra");
    dal.cari.mockResolvedValue({ ...menunggu, disetujuiAt: KINI });
    await layanan.konfirmasi("k", "n1", DOKTER, KINI);
    expect(dal.konfirmasi).toHaveBeenCalledTimes(1);
  });

  it("konfirmasi dari papan hanya menemukan penilaian milik dokter itu", async () => {
    dal.cari.mockResolvedValue({ id: "n1", dokter: "dr. Hendra, Sp.An", dokterPegawaiId: "p-hendra", createdAt: KINI, disetujuiAt: null });
    await expect(layanan.konfirmasiMilik("n1", DOKTER_LAIN, KINI)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await layanan.konfirmasiMilik("n1", DOKTER, KINI);
    expect(dal.konfirmasi).toHaveBeenCalledWith("n1", KINI, "u-hendra");
  });
});
