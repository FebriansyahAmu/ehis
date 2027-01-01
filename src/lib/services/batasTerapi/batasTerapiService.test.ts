import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { PutuskanBatasInput, TetapkanInput } from "@/lib/schemas/batasTerapi/batasTerapi";

const palsu = vi.hoisted(() => ({
  kunjungan: vi.fn(), daftar: vi.fn(), buat: vi.fn(), cari: vi.fn(), listAsalIgd: vi.fn(),
  sendiri: vi.fn(), petugasAktif: vi.fn(), kebijakan: vi.fn(), terima: vi.fn(), konfirmasi: vi.fn(), dokter: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (jalankan: (tx: object) => unknown) => jalankan({}) }));
vi.mock("@/lib/dal/batasTerapi/batasTerapiDal", () => ({
  kunjungan: palsu.kunjungan, daftar: palsu.daftar, daftarRingkas: palsu.daftar, buat: palsu.buat, cari: palsu.cari,
}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({ ruangan: async () => ({ nama: "ICU Lantai 2" }) }));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({ listAsalIgd: palsu.listAsalIgd }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ kunci: vi.fn() }));
vi.mock("@/lib/dal/petugasKedua/petugasKeduaDal", () => ({ findAktif: palsu.petugasAktif }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Petugas Login" }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({ pastikanDokter: palsu.dokter }));
vi.mock("@/lib/services/intensif/dokterPemutus", () => ({ makeDokterPemutus: () => ({ sendiri: palsu.sendiri }) }));
vi.mock("@/lib/services/master/kebijakanBatasTerapiService", () => ({ kebijakanBatasTerapiService: { muat: palsu.kebijakan } }));
vi.mock("@/lib/services/petugasKedua/petugasKeduaService", () => ({
  listPetugasKedua: vi.fn(),
  petugasKeduaService: { terima: palsu.terima, konfirmasi: palsu.konfirmasi },
  petugasKeduaWajib: () => new Error("Minta saksi mengonfirmasi"),
  SAKSI_KEPUTUSAN: {},
}));

import { batasTerapiService } from "./batasTerapiService";

const KINI = new Date("2027-01-02T03:00:00.000Z");
const K = "11111111-1111-4111-8111-111111111111";
const IGD = "22222222-2222-4222-8222-222222222222";
const DOKTER = { userId: "u1", pegawaiId: "p1" } as unknown as Actor;
const SK = { nomorSk: "SK-12/2026", tanggalSk: "2026-12-01", kriteria: "Terminal" };

const dirawat = (isi: object = {}) => ({
  id: K, patientId: "pasien", unit: "RawatInap", status: "InService", kelas: "ICU", ruanganId: "icu", waktuKunjungan: KINI, dilayaniAt: KINI, selesaiAt: null,
  mutasi: [], spriRiwayat: [], disposisi: null, ...isi,
});

const baris = (isi: object = {}) => ({
  id: "lama", kunjunganId: K, aksi: "Tetapkan", status: "TanpaRjp", dasar: "KeinginanPasien", alasan: "Kanker stadium akhir", waliNama: null, waliHubungan: null,
  waliKontak: null, informasi: ["Kondisi"], perawatan: null, terapi: {}, tim: [], konsultan: [], konsultasiPada: null, nomorSk: null, saksi: "Ns. Dewi",
  saksiPegawaiId: "p9", saksiBukti: "bukti-lama", catatan: null, isianLama: null, ruanganNama: "Melati", dokter: "dr. Rina", dokterPegawaiId: "p1", petugas: "dr. Rina",
  createdAt: new Date("2027-01-01T03:00:00.000Z"), kunjungan: { patientId: "pasien", unit: "RawatInap" }, ...isi,
});

const TETAPKAN: TetapkanInput = {
  aksi: "Tetapkan", menggantikan: null, status: "TanpaRjp", dasar: "PermintaanKeluarga", alasan: "Gagal multiorgan", waliNama: "Budi", waliHubungan: "Anak", waliKontak: "",
  informasi: ["Kondisi", "Akibat", "Pilihan", "BisaDiubah"], perawatan: "", terapi: {}, tim: [], konsultan: [], konsultasiPada: null, catatan: "", buktiSaksi: "bukti",
};

const putuskan = (input: PutuskanBatasInput) => batasTerapiService.putuskan(K, input, DOKTER, "permintaan", KINI);
const tersimpan = () => palsu.buat.mock.calls[0][0];

beforeEach(() => {
  Object.values(palsu).forEach((f) => f.mockReset());
  palsu.kunjungan.mockImplementation(async (id: string) => (id === K ? dirawat() : null));
  palsu.listAsalIgd.mockResolvedValue([]);
  palsu.daftar.mockResolvedValue([]);
  palsu.buat.mockResolvedValue({ id: "permintaan", authorUserId: "u1" });
  palsu.cari.mockResolvedValue(null);
  palsu.sendiri.mockResolvedValue({ pegawaiId: "p1", nama: "dr. Rina" });
  palsu.petugasAktif.mockResolvedValue({ id: "p1" });
  palsu.kebijakan.mockResolvedValue(null);
  palsu.terima.mockResolvedValue({ nama: "Ns. Dewi", pegawaiId: "p9", bukti: "jti" });
  palsu.dokter.mockImplementation(async (id: string) => ({ pegawaiId: id, nama: `dr. ${id}` }));
});

describe("menetapkan status resusitasi", () => {
  it("menyimpan nama dokter dan saksi dari server, bukan dari layar", async () => {
    await putuskan(TETAPKAN);
    expect(tersimpan()).toMatchObject({
      id: "permintaan", kunjunganId: K, aksi: "Tetapkan", status: "TanpaRjp", dokter: "dr. Rina", dokterPegawaiId: "p1", saksi: "Ns. Dewi", saksiBukti: "jti",
      waliNama: "Budi", ruanganNama: "ICU Lantai 2", petugas: "Petugas Login", menggantikanId: null, nomorSk: null,
    });
  });

  it("hanya dokter dari akunnya sendiri", async () => {
    palsu.sendiri.mockResolvedValue(null);
    await expect(putuskan(TETAPKAN)).rejects.toThrow("hanya bisa ditetapkan dokter");
    expect(palsu.buat).not.toHaveBeenCalled();
  });

  it("menolak tanpa saksi", async () => {
    await expect(putuskan({ ...TETAPKAN, buktiSaksi: null })).rejects.toThrow("Minta saksi");
  });

  it("saksi terikat pada isi keputusan yang dikonfirmasinya", async () => {
    palsu.kebijakan.mockResolvedValue(SK);
    const konfirmasi = { pegawaiId: "p9", pin: "123456" };
    const tujuan = async (keputusan: TetapkanInput) => {
      await batasTerapiService.konfirmasiSaksi(K, { ...konfirmasi, keputusan }, DOKTER);
      return palsu.konfirmasi.mock.lastCall?.[2];
    };
    await putuskan(TETAPKAN);
    const dipakai = palsu.terima.mock.calls[0][2];
    expect(await tujuan({ ...TETAPKAN, buktiSaksi: null, catatan: "Tambahan" })).toBe(dipakai);
    expect(await tujuan({ ...TETAPKAN, terapi: { Ventilasi: "Dihentikan" } })).not.toBe(dipakai);
    expect(await tujuan({ ...TETAPKAN, alasan: "Alasan lain" })).not.toBe(dipakai);
  });

  it("menolak membatasi terapi sebelum SK Direktur diisi", async () => {
    await expect(putuskan({ ...TETAPKAN, terapi: { Ventilasi: "Dihentikan" } })).rejects.toMatchObject({ details: { fields: { terapi: expect.stringContaining("Direktur") } } });
  });

  it("menyimpan nomor SK, tim, dan konsultan bila terapi dibatasi", async () => {
    palsu.kebijakan.mockResolvedValue(SK);
    await putuskan({ ...TETAPKAN, terapi: { Ventilasi: "Dihentikan" }, tim: ["p1", "p2"], konsultan: ["p3"], konsultasiPada: "2027-01-01" });
    expect(tersimpan()).toMatchObject({ nomorSk: "SK-12/2026", tim: [{ pegawaiId: "p2", nama: "dr. p2" }], konsultan: [{ pegawaiId: "p3", nama: "dr. p3" }] });
  });

  it("tidak menyimpan data wali bila pasien memutuskan sendiri", async () => {
    await putuskan({ ...TETAPKAN, dasar: "KeinginanPasien" });
    expect(tersimpan().waliNama).toBeUndefined();
  });

  it("menolak bila statusnya sudah diubah petugas lain", async () => {
    palsu.daftar.mockResolvedValue([baris()]);
    await expect(putuskan(TETAPKAN)).rejects.toThrow("baru saja diubah");
  });

  it("menolak resusitasi penuh lewat tombol Tetapkan selama masih dibatasi", async () => {
    palsu.daftar.mockResolvedValue([baris()]);
    await expect(putuskan({ ...TETAPKAN, menggantikan: "lama", status: "Penuh" })).rejects.toThrow("baru saja diubah");
  });

  it("menolak pasien yang tidak sedang dirawat", async () => {
    palsu.kunjungan.mockResolvedValue(dirawat({ status: "Completed" }));
    await expect(putuskan(TETAPKAN)).rejects.toThrow("selama pasien dirawat");
  });

  it("tidak mencatat dua kali bila kirimannya diulang", async () => {
    palsu.cari.mockResolvedValue({ id: "permintaan", authorUserId: "u1" });
    await putuskan(TETAPKAN);
    expect(palsu.buat).not.toHaveBeenCalled();
  });
});

describe("meninjau dan mengembalikan", () => {
  beforeEach(() => palsu.daftar.mockResolvedValue([baris({ terapi: { Transfusi: "TidakDimulai" }, nomorSk: "SK-12/2026" })]));

  it("tinjauan menyalin keputusan lama tanpa memakai ulang bukti saksinya", async () => {
    await putuskan({ aksi: "Tinjau", menggantikan: "lama", catatan: "" });
    expect(tersimpan()).toMatchObject({ aksi: "Tinjau", status: "TanpaRjp", terapi: { Transfusi: "TidakDimulai" }, nomorSk: "SK-12/2026", saksi: "Ns. Dewi", dokter: "dr. Rina", menggantikanId: "lama" });
    expect(tersimpan().saksiBukti).toBeUndefined();
  });

  it("perawat bisa mengembalikan ke resusitasi penuh", async () => {
    palsu.sendiri.mockResolvedValue(null);
    await putuskan({ aksi: "Cabut", menggantikan: "lama", alasan: "Keluarga berubah pikiran" });
    expect(tersimpan()).toMatchObject({ aksi: "Cabut", status: "Penuh", alasan: "Keluarga berubah pikiran", menggantikanId: "lama" });
  });

  describe("selama pasien IGD menunggu bangsal", () => {
    const menunggu = (spriRiwayat: object[] = []) => dirawat({ unit: "IGD", status: "Completed", disposisi: "Rawat_Inap", spriRiwayat });
    const cabut = () => putuskan({ aksi: "Cabut", menggantikan: "lama", alasan: "Keluarga berubah pikiran" });

    it("tetap bisa ditinjau dan dikembalikan ke resusitasi penuh", async () => {
      palsu.kunjungan.mockResolvedValue(menunggu());
      await cabut();
      expect(tersimpan()).toMatchObject({ aksi: "Cabut", status: "Penuh" });
      await putuskan({ aksi: "Tinjau", menggantikan: "lama", catatan: "" });
      expect(palsu.buat).toHaveBeenLastCalledWith(expect.objectContaining({ aksi: "Tinjau", status: "TanpaRjp" }), expect.anything());
    });

    it("tidak lagi lewat IGD sesudah bangsal menerima", async () => {
      palsu.kunjungan.mockImplementation(async (id: string) => (id === K ? menunggu([{ riKunjunganId: IGD }]) : dirawat({ id: IGD })));
      await expect(cabut()).rejects.toThrow("selama pasien dirawat");
    });
  });

  it("petugas lain tidak bisa mengembalikan", async () => {
    palsu.petugasAktif.mockResolvedValue(null);
    await expect(putuskan({ aksi: "Cabut", menggantikan: "lama", alasan: "Salah" })).rejects.toThrow("Hanya dokter dan perawat");
  });
});

describe("status yang berlaku", () => {
  const RANAP = dirawat({ mutasi: [] });

  it("belum ditetapkan bila belum ada keputusan", async () => {
    expect(await batasTerapiService.ringkas(K)).toMatchObject({ status: null, tinjau: null, sebelumnya: null });
  });

  it("keputusan di perawatan sebelumnya hanya jadi pengingat", async () => {
    palsu.daftar.mockResolvedValue([baris({ kunjunganId: IGD })]);
    expect(await batasTerapiService.ringkas(K)).toMatchObject({ status: null, sebelumnya: { status: "TanpaRjp", perawatanIni: false } });
  });

  it("isian formulir lama di perawatan ini diberitahukan tersendiri", async () => {
    palsu.daftar.mockResolvedValue([baris({ aksi: "Lama" })]);
    expect(await batasTerapiService.ringkas(K)).toMatchObject({ status: null, sebelumnya: { status: "TanpaRjp", perawatanIni: true } });
  });

  it("minta ditinjau ulang sesudah pasien pindah ruangan", async () => {
    palsu.kunjungan.mockResolvedValue({ ...RANAP, mutasi: [{ id: "m", selesaiAt: KINI, dariKelas: "ICU", keKelas: "Kelas_1", dariRuanganId: "icu", keRuanganId: "melati" }] });
    palsu.daftar.mockResolvedValue([baris()]);
    expect(await batasTerapiService.ringkas(K)).toMatchObject({ status: "TanpaRjp", tinjau: "PindahRuangan" });
  });

  it("pindah bed di ruangan yang sama tidak minta ditinjau", async () => {
    palsu.kunjungan.mockResolvedValue({ ...RANAP, mutasi: [{ id: "m", selesaiAt: KINI, dariKelas: "ICU", keKelas: "ICU", dariRuanganId: "icu", keRuanganId: "icu" }] });
    palsu.daftar.mockResolvedValue([baris()]);
    expect(await batasTerapiService.ringkas(K)).toMatchObject({ status: "TanpaRjp", tinjau: null });
  });
});
