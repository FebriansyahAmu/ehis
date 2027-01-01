import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

const palsu = vi.hoisted(() => ({
  penilaian: { kunjungan: vi.fn(), listJawaban: vi.fn(), buat: vi.fn(), cari: vi.fn() },
  mutasi: { findPendingByKunjungan: vi.fn(), findById: vi.fn(), gantiBed: vi.fn(), markBatal: vi.fn() },
  kunjungan: { kunci: vi.fn(), findById: vi.fn(), gantiBed: vi.fn() },
  bed: { listActive: vi.fn() },
  ruangan: { findLocation: vi.fn() },
  alokasi: { reserve: vi.fn(), releaseReserved: vi.fn() },
  bahan: vi.fn(),
  asalIgd: vi.fn(),
  dokterSendiri: vi.fn(),
  gugurkan: vi.fn(),
  selesai: vi.fn(),
  terima: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => palsu.penilaian);
vi.mock("@/lib/dal/intensif/rawatDal", () => ({ listAsalIgd: palsu.asalIgd }));
vi.mock("@/lib/dal/intensif/kriteriaIntensifDal", () => ({}));
vi.mock("@/lib/dal/mutasiDal", () => palsu.mutasi);
vi.mock("@/lib/dal/kunjunganDal", () => palsu.kunjungan);
vi.mock("@/lib/dal/bedAllocationDal", () => palsu.bed);
vi.mock("@/lib/dal/ruanganDal", () => palsu.ruangan);
vi.mock("@/lib/dal/diagnosa/diagnosaDal", () => ({ listUtamaByKunjunganIds: async () => [{ kodeIcd10: "A41.9", namaDiagnosis: "Sepsis" }] }));
vi.mock("@/lib/services/batasTerapi/statusBerlaku", () => ({ ringkasResusitasi: async () => null }));
vi.mock("@/lib/services/bedAllocationService", () => ({ bedAllocationService: palsu.alokasi }));
vi.mock("@/lib/services/dokterKunjungan/dokterKunjunganService", () => ({
  cariDpjp: palsu.dokterSendiri, pastikanDokter: async (pegawaiId: string) => ({ pegawaiId, nama: "dr. Hendra" }), listDokterKunjungan: async () => [{ pegawaiId: "p-hendra" }],
}));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "Ns. Rina" }));
vi.mock("@/lib/services/kunjungan/pembatalanService", () => ({ pembatalanService: { gugurkan: palsu.gugurkan } }));
vi.mock("@/lib/services/kunjunganService", () => ({ kunjunganService: { transition: palsu.terima } }));
vi.mock("@/lib/services/mutasiService", () => ({ mutasiService: { selesai: palsu.selesai } }));
vi.mock("./bahanKriteria", async (asli) => ({ ...await asli<object>(), makeMuatBahan: () => palsu.bahan }));
vi.mock("./dataPasienService", () => ({ dataPasienService: {} }));

import type { JawabInput } from "@/lib/schemas/intensif/permintaan";
import { permintaanIntensifService as layanan } from "./permintaanIntensifService";

const KINI = new Date("2026-12-31T04:00:00.000Z");
const petugas = (areaKerja: string[]) =>
  ({ userId: "u-rina", pegawaiId: "p-rina", isSuperuser: false, isGlobal: false, permissions: new Set(), careUnits: ["RawatInap"], areaKerja }) as unknown as Actor;
const PERAWAT = petugas(["Intensif"]);
const BANGSAL = petugas(["RawatInap"]);

const butir = { id: "napas", kelompok: "Napas", teks: "Laju napas", batas: null, data: null, usulan: null };
const bahan = (status: "Berlaku" | "Draf") => ({ kriteria: { id: "k1", status, pengesahan: null }, masuk: [butir], keluar: [], sidik: "s" });
const kunjungan = (isi: object = {}) => ({
  id: "k", unit: "RawatInap", areaRawat: "RawatInap", status: "InService", version: 3, kelas: "Kelas_1", patientId: "p", ruanganId: "melati", asalMasuk: null,
  dilayaniAt: KINI, waktuKunjungan: KINI, mutasi: [], sep: null, ...isi,
});
const PINDAH = {
  id: "m1", version: 2, dariKelas: "Kelas_1", keKelas: "ICU", keRuanganId: "icu", dariRuanganNama: "Melati", alasan: "Sesak", catatan: null, diajukanOleh: "Ns. Sari", diajukanAt: KINI, lembarTransfer: null,
};
const ORDER = kunjungan({ areaRawat: "Intensif", status: "Registered", kelas: "ICU", ruanganId: "icu", asalMasuk: "Dari IGD" });
const bed = (id: string, status = "active") => ({ id, kode: id.toUpperCase(), nama: id, status });
const isi = (ubahan: Partial<JawabInput> = {}): JawabInput => ({
  mutasiId: "m1", jawabanSebelumnya: null, jawaban: "Terima", nilaiKriteria: true, sidik: "s", terpenuhi: ["napas"], prioritas: 1, alasan: "", dokterPegawaiId: "p-hendra", bedId: "b1", ...ubahan,
});
const jawab = (ubahan: Partial<JawabInput> = {}, siapa = PERAWAT) => layanan.jawab("k", isi(ubahan), siapa, "id-1", KINI);
const tersimpan = () => palsu.penilaian.buat.mock.calls[0]?.[0];

beforeEach(() => {
  vi.resetAllMocks();
  palsu.penilaian.kunjungan.mockResolvedValue(kunjungan());
  palsu.penilaian.listJawaban.mockResolvedValue([]);
  palsu.penilaian.cari.mockResolvedValue(null);
  palsu.penilaian.buat.mockImplementation(async (data: object) => data);
  palsu.mutasi.findPendingByKunjungan.mockResolvedValue(PINDAH);
  palsu.mutasi.gantiBed.mockResolvedValue(1);
  palsu.mutasi.markBatal.mockResolvedValue(1);
  palsu.kunjungan.findById.mockResolvedValue({ id: "k", version: 3 });
  palsu.ruangan.findLocation.mockResolvedValue({ id: "icu", nama: "ICU", locationType: "ICU", beds: [bed("b1"), bed("b2")] });
  palsu.bed.listActive.mockResolvedValue([]);
  palsu.asalIgd.mockResolvedValue([]);
  palsu.bahan.mockResolvedValue(bahan("Berlaku"));
  palsu.dokterSendiri.mockResolvedValue(null);
});

describe("membaca permintaan", () => {
  it("menampilkan asal, diagnosis, dan keadaan tiap bed", async () => {
    palsu.bed.listActive.mockResolvedValue([{ bedId: "b2", kunjunganId: "k", status: "Reserved" }, { bedId: "b1", kunjunganId: "lain", status: "Occupied" }]);
    const { permintaan, dokter } = await layanan.state("k", PERAWAT, KINI);
    expect(permintaan).toMatchObject({ cara: "pindah", mutasiId: "m1", jenis: "ICU", asal: "Melati", diagnosa: "A41.9 Sepsis", bedId: "b2" });
    expect(permintaan.bed.map((b) => b.state)).toEqual(["occupied", "target"]);
    expect(dokter).toHaveLength(1);
  });

  it("menunjuk rekam medis pengirimnya, yaitu IGD untuk pasien yang diadmisi dari IGD", async () => {
    await expect(layanan.state("k", PERAWAT, KINI)).resolves.toMatchObject({ rekamPengirim: { kunjunganId: "k", area: "RawatInap" } });
    palsu.penilaian.kunjungan.mockResolvedValue(ORDER);
    palsu.mutasi.findPendingByKunjungan.mockResolvedValue(null);
    await expect(layanan.state("k", PERAWAT, KINI)).resolves.toMatchObject({ rekamPengirim: null });
    palsu.asalIgd.mockResolvedValue([{ ranapId: "k", igd: { id: "igd-1", dilayaniAt: KINI, waktuKunjungan: KINI, mutasi: [], ventilasi: [], akhirRawat: KINI } }]);
    await expect(layanan.state("k", PERAWAT, KINI)).resolves.toMatchObject({ rekamPengirim: { kunjunganId: "igd-1", area: "IGD" } });
  });

  it("hanya untuk petugas ruang intensif, dan hanya selama permintaannya masih ada", async () => {
    await expect(layanan.state("k", BANGSAL, KINI)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(palsu.penilaian.kunjungan).not.toHaveBeenCalled();
    palsu.mutasi.findPendingByKunjungan.mockResolvedValue(null);
    await expect(layanan.state("k", PERAWAT, KINI)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
  });
});

describe("menjawab permintaan", () => {
  it("menerima menyimpan kriteria dan memesan bed yang dipilih", async () => {
    await jawab();
    expect(palsu.alokasi.reserve).toHaveBeenCalledWith("b1", "k", expect.anything());
    expect(palsu.mutasi.gantiBed).toHaveBeenCalledWith("m1", 2, { keBedId: "b1", keBedKode: "B1" }, expect.anything());
    expect(tersimpan()).toMatchObject({
      id: "id-1", arah: "Masuk", jawaban: "Terima", mutasiId: "m1", memenuhi: true, prioritas: 1, darurat: false, dokter: "dr. Hendra", disetujuiAt: null, penilai: "Ns. Rina",
    });
    expect(tersimpan().butir).toEqual([{ ...butir, terpenuhi: true }]);
  });

  it("bed yang sudah dipesan pengirim dipakai apa adanya, atau diganti dalam satu langkah", async () => {
    palsu.bed.listActive.mockResolvedValue([{ bedId: "b1", kunjunganId: "k", status: "Reserved" }]);
    await jawab();
    expect(palsu.alokasi.reserve).not.toHaveBeenCalled();
    await jawab({ bedId: "b2" });
    expect(palsu.alokasi.releaseReserved).toHaveBeenCalledWith("k", expect.anything());
    expect(palsu.alokasi.reserve).toHaveBeenCalledWith("b2", "k", expect.anything());
  });

  it("menolak bed yang baru dipakai pasien lain dan permintaan tanpa bed", async () => {
    palsu.bed.listActive.mockResolvedValue([{ bedId: "b1", kunjunganId: "lain", status: "Occupied" }]);
    await expect(jawab()).rejects.toMatchObject({ details: { fields: { bedId: expect.any(String) } } });
    await expect(jawab({ bedId: null })).rejects.toMatchObject({ details: { fields: { bedId: expect.any(String) } } });
    expect(palsu.penilaian.buat).not.toHaveBeenCalled();
  });

  it("pasien darurat diterima tanpa kriteria dan tanpa bed, lalu ditandai", async () => {
    await jawab({ nilaiKriteria: false, sidik: null, terpenuhi: [], prioritas: null, bedId: null });
    expect(tersimpan()).toMatchObject({ darurat: true, memenuhi: null, prioritas: null, butir: [] });
  });

  it("kriteria draf boleh dilewati tanpa dianggap darurat", async () => {
    palsu.bahan.mockResolvedValue(bahan("Draf"));
    await jawab({ nilaiKriteria: false, sidik: null, terpenuhi: [], prioritas: null });
    expect(tersimpan()).toMatchObject({ darurat: false, memenuhi: null });
  });

  it("menunda dan menolak wajib beralasan", async () => {
    await expect(jawab({ jawaban: "Tunda" })).rejects.toMatchObject({ details: { fields: { alasan: expect.any(String) } } });
    await jawab({ jawaban: "Tunda", alasan: "Bed penuh" });
    expect(tersimpan()).toMatchObject({ jawaban: "Tunda", alasan: "Bed penuh", memenuhi: null, prioritas: null });
    expect(palsu.alokasi.reserve).not.toHaveBeenCalled();
    expect(palsu.mutasi.markBatal).not.toHaveBeenCalled();
  });

  it("menolak pindah melepas pesanan bed dan menutup permintaannya", async () => {
    await jawab({ jawaban: "Tolak", alasan: "Cukup dipantau di bangsal" });
    expect(palsu.alokasi.releaseReserved).toHaveBeenCalledWith("k", expect.anything());
    expect(palsu.mutasi.markBatal).toHaveBeenCalledWith("m1", 2, "Ns. Rina", "Ditolak ICU: Cukup dipantau di bangsal", KINI, expect.anything());
    expect(palsu.gugurkan).not.toHaveBeenCalled();
  });

  it("menolak admisi membatalkan pendaftaran rawat inapnya", async () => {
    palsu.penilaian.kunjungan.mockResolvedValue(ORDER);
    await jawab({ mutasiId: null, jawaban: "Tolak", alasan: "Tidak memerlukan ICU" });
    expect(palsu.gugurkan).toHaveBeenCalledWith({ id: "k", version: 3 }, "Ditolak ICU: Tidak memerlukan ICU", expect.anything());
  });

  it("menolak jawaban untuk permintaan yang sudah berganti atau baru dijawab petugas lain", async () => {
    await expect(jawab({ mutasiId: null })).rejects.toMatchObject({ code: "CONFLICT" });
    palsu.penilaian.listJawaban.mockResolvedValue([{ id: "j1", kunjunganId: "k", mutasiId: "m1", jawaban: "Terima", penilai: "Ns. Tono", createdAt: KINI }]);
    await expect(jawab()).rejects.toThrow("Ns. Tono");
    expect(palsu.penilaian.buat).not.toHaveBeenCalled();
  });

  it("permintaan yang sudah diterima bisa diterima ulang di bed lain", async () => {
    palsu.penilaian.listJawaban.mockResolvedValue([{ id: "j1", kunjunganId: "k", mutasiId: "m1", jawaban: "Terima", penilai: "Ns. Tono", createdAt: KINI }]);
    palsu.bed.listActive.mockResolvedValue([{ bedId: "b1", kunjunganId: "k", status: "Reserved" }]);
    await jawab({ jawabanSebelumnya: "j1", bedId: "b2" });
    expect(palsu.alokasi.reserve).toHaveBeenCalledWith("b2", "k", expect.anything());
    expect(tersimpan()).toMatchObject({ jawaban: "Terima" });
  });

  it("menolak petugas di luar ruang intensif dan kiriman ulang tidak dicatat dua kali", async () => {
    await expect(jawab({}, BANGSAL)).rejects.toMatchObject({ code: "FORBIDDEN" });
    palsu.penilaian.cari.mockResolvedValue({ id: "id-1", authorUserId: "u-rina", jawaban: "Terima", createdAt: KINI, disetujuiAt: null });
    await jawab();
    expect(palsu.penilaian.buat).not.toHaveBeenCalled();
  });
});

describe("pasien tiba", () => {
  it("menyelesaikan pindah atau menerima admisinya", async () => {
    palsu.mutasi.findById.mockResolvedValue(PINDAH);
    await layanan.tiba("k", { mutasiId: "m1" }, BANGSAL);
    expect(palsu.selesai).toHaveBeenCalledWith("k", "m1", BANGSAL);
    palsu.penilaian.kunjungan.mockResolvedValue(ORDER);
    await layanan.tiba("k", { mutasiId: null }, PERAWAT);
    expect(palsu.terima).toHaveBeenCalledWith("k", "receive", 3, PERAWAT);
  });

  it("tidak dipakai untuk pindah ke bangsal dan pasien di luar cakupan petugas", async () => {
    palsu.mutasi.findById.mockResolvedValue({ ...PINDAH, keKelas: "Kelas_1" });
    await expect(layanan.tiba("k", { mutasiId: "m1" }, PERAWAT)).rejects.toMatchObject({ code: "NOT_FOUND" });
    palsu.penilaian.kunjungan.mockResolvedValue(kunjungan({ unit: "IGD", areaRawat: "IGD" }));
    await expect(layanan.tiba("k", { mutasiId: "m1" }, BANGSAL)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(palsu.selesai).not.toHaveBeenCalled();
  });
});
