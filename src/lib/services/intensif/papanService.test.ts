import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

vi.mock("@/lib/dal/intensif/papanDal", () => ({}));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({}));
vi.mock("@/lib/dal/master/acuanObatDal", () => ({}));
vi.mock("@/lib/services/dokterKunjungan/namaDpjp", () => ({ muatNamaDpjp: vi.fn() }));

import { susunPenilaiBatas, type PenilaiBatas } from "@/lib/services/obat/batasObatService";
import { makePapanService } from "./papanService";

const KINI = new Date("2026-12-31T04:00:00.000Z");
const jam = (teks: string) => new Date(`2026-12-31T${teks}:00.000Z`);

const dal = {
  listPasien: vi.fn(), listRuangan: vi.fn(), listAdmisi: vi.fn(), listPindah: vi.fn(),
  listAlokasi: vi.fn(), listTandaVital: vi.fn(), listPenilaian: vi.fn(), listObat: vi.fn(),
};
const muatBatas = vi.fn<(kodeObat: readonly string[]) => Promise<PenilaiBatas>>(async () => susunPenilaiBatas(["HighAlert"], new Map()));
const layanan = makePapanService({
  dal: dal as never,
  muatBatas,
  namaDpjp: async () => (id) => (id ? `dr. ${id}` : null),
});

const petugas = (careUnits: string[], areaKerja: string[]) =>
  ({ isSuperuser: false, isGlobal: false, permissions: new Set(), careUnits, areaKerja }) as unknown as Actor;
const ICU = petugas(["RawatInap"], ["Intensif"]);
const BANGSAL = petugas(["RawatInap"], ["RawatInap"]);

const orang = (nama: string) => ({ nama, noRm: `RM-${nama}`, gender: "L", tanggalLahir: new Date("1970-05-01T00:00:00.000Z") });
const pasien = (id: string, isi: object = {}) => ({
  id, unit: "RawatInap", areaRawat: "Intensif", dpjpId: "Budi", pasien: orang(id), ruanganId: "icu", dilayaniAt: jam("01:00"),
  waktuKunjungan: jam("00:30"), ventilasi: [], mutasi: [], ...isi,
});
const bed = (id: string, nama: string, status = "active") => ({ id, kode: id.toUpperCase(), nama, status });
const ruangan = (id: string, isi: object = {}) => ({ id, nama: id.toUpperCase(), locationType: "ICU", active: true, deletedAt: null, beds: [], ...isi });
const resep = (namaObat: string, kunjunganId: string, isi: object = {}, obat: object = {}) => ({
  kodeObat: namaObat, namaObat, kategori: "Keras", isHAM: false, rute: "Intravena", durasiHari: 1, instruksi: [], ...obat,
  order: { kunjunganId, status: "Selesai", createdAt: jam("01:00"), kunjungan: { unit: "RawatInap" }, ...isi },
});
const alokasi = (bedId: string, kunjunganId: string, status = "Occupied") => ({ bedId, kunjunganId, status, kunjungan: { pasien: { nama: kunjunganId } } });

beforeEach(() => {
  muatBatas.mockClear();
  Object.values(dal).forEach((f) => f.mockReset().mockResolvedValue([]));
});

const nilai = (kunjunganId: string, arah: string, memenuhi: boolean, prioritas: number | null, pada: string, isi: object = {}) =>
  ({ kunjunganId, arah, jenisRuangan: "ICU", memenuhi, prioritas, disetujuiAt: jam(pada), createdAt: jam(pada), ...isi });

describe("papan perawatan intensif", () => {
  it("menampilkan bed terisi, dipesan, kosong, dan nonaktif menurut nomornya", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu", { beds: [bed("b10", "Bed 10"), bed("b2", "Bed 2"), bed("b1", "Bed 1"), bed("b3", "Bed 3", "suspended")] })]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    dal.listAlokasi.mockResolvedValue([alokasi("b2", "Joko"), alokasi("b10", "Siti", "Reserved")]);
    const { ruangan: [icu] } = await layanan.papan(ICU, KINI);
    expect(icu.bed.map((b) => [b.nama, b.state, b.atasNama])).toEqual([
      ["Bed 1", "available", null], ["Bed 2", "occupied", "Joko"], ["Bed 3", "inactive", null], ["Bed 10", "reserved", "Siti"],
    ]);
    expect(icu.tanpaBed).toEqual([]);
  });

  it("menampilkan pasien yang belum tercatat di bed", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu", { beds: [bed("b1", "Bed 1")] })]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    const { ruangan: [icu] } = await layanan.papan(ICU, KINI);
    expect(icu.tanpaBed.map((p) => p.nama)).toEqual(["Joko"]);
  });

  it("menyembunyikan ruangan nonaktif, kecuali masih ada pasiennya", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu", { active: false }), ruangan("hcu", { active: false }), ruangan("picu", { deletedAt: KINI })]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    expect((await layanan.papan(ICU, KINI)).ruangan.map((r) => r.id)).toEqual(["icu"]);
  });

  it("merangkum keadaan pasien dari data terakhirnya", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko", {
      ventilasi: [{ jenis: "Invasif", mulaiAt: jam("02:00") }],
      mutasi: [
        { status: "Selesai", selesaiAt: new Date("2026-12-29T04:00:00.000Z"), dariKelas: "Kelas_1", keKelas: "ICU", keRuanganId: "icu", keRuanganNama: "ICU" },
        { status: "Diajukan", selesaiAt: null, dariKelas: "ICU", keKelas: "Kelas_1", keRuanganId: "melati", keRuanganNama: "Melati" },
      ],
    })]);
    dal.listTandaVital.mockResolvedValue([{ kunjunganId: "Joko", sistolik: 90, diastolik: 60, spo2: 95, waktu: jam("02:30") }]);
    dal.listObat.mockResolvedValue([
      resep("Norepinefrin 4 mg", "Joko", { createdAt: new Date("2026-12-29T01:00:00.000Z") }),
      resep("Dobutamin 250 mg", "Joko", { status: "Dibatalkan" }),
    ]);
    const { ruangan: [{ tanpaBed: [joko] }] } = await layanan.papan(ICU, KINI);
    expect(joko).toMatchObject({
      hariKe: 3,
      dpjpNama: "dr. Budi",
      belumDiadmisi: false,
      ventilator: { invasif: true, mulaiAt: "2026-12-31T02:00:00.000Z" },
      vasoaktif: ["Norepinefrin"],
      tandaVital: { map: 70, spo2: 95, waktu: "2026-12-31T02:30:00.000Z" },
      pantauan: { jatuhTempoAt: "2026-12-31T03:30:00.000Z", lewatMenit: 30 },
      pindahKe: "Melati",
    });
  });

  it("tidak lagi menampilkan obat IGD yang durasinya sudah habis, karena resep IGD tidak bisa dihentikan", async () => {
    const IGD = { kunjungan: { unit: "IGD" } };
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko", { unit: "IGD" })]);
    dal.listObat.mockResolvedValue([
      resep("Norepinefrin 4 mg", "Joko", IGD),
      resep("Epinefrin 1 mg", "Joko", { ...IGD, createdAt: new Date("2026-12-30T01:00:00.000Z") }),
    ]);
    expect((await layanan.papan(ICU, KINI)).ruangan[0].tanpaBed[0].vasoaktif).toEqual(["Norepinefrin"]);
  });

  it("tidak menampilkan obat rawat inap yang sudah berhenti otomatis, kecuali diperpanjang", async () => {
    const KEMARIN = { createdAt: new Date("2026-12-30T01:00:00.000Z") };
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    dal.listObat.mockResolvedValue([
      resep("Norepinefrin 4 mg", "Joko", KEMARIN, { isHAM: true }),
      resep("Vasopresin 20 IU", "Joko", KEMARIN, { isHAM: true, instruksi: [{ jenis: "Lanjut", berlakuSampai: jam("23:00") }] }),
      resep("Dobutamin 250 mg", "Joko", KEMARIN),
    ]);
    expect((await layanan.papan(ICU, KINI)).ruangan[0].tanpaBed[0].vasoaktif).toEqual(["Dobutamin", "Vasopresin"]);
  });

  it("hanya memeriksa batas pemakaian obat vasoaktif", async () => {
    dal.listObat.mockResolvedValue([resep("Parasetamol 500 mg", "Joko")]);
    await layanan.papan(ICU, KINI);
    expect(muatBatas).not.toHaveBeenCalled();
    dal.listObat.mockResolvedValue([resep("Parasetamol 500 mg", "Joko"), resep("Dopamin 200 mg", "Joko")]);
    await layanan.papan(ICU, KINI);
    expect(muatBatas).toHaveBeenCalledWith(["Dopamin 200 mg"]);
  });

  it("menampilkan prioritas dan kesiapan keluar dari penilaian yang terakhir", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko"), pasien("Siti"), pasien("Rahmat")]);
    dal.listPenilaian.mockResolvedValue([
      nilai("Joko", "Masuk", true, 1, "01:00"), nilai("Joko", "Keluar", true, null, "03:00"),
      nilai("Siti", "Keluar", true, null, "01:00"), nilai("Siti", "Masuk", true, 2, "03:00"),
    ]);
    const { ruangan: [{ tanpaBed }] } = await layanan.papan(ICU, KINI);
    expect(tanpaBed.map(({ nama, prioritas, siapKeluar }) => [nama, prioritas, siapKeluar])).toEqual([["Joko", 1, true], ["Siti", 2, false], ["Rahmat", null, false]]);
  });

  it("tidak memakai penilaian dari ruangan lain atau perawatan intensif sebelumnya", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([
      pasien("Joko"),
      pasien("Siti", { mutasi: [{ status: "Selesai", selesaiAt: jam("03:00"), dariKelas: "Kelas_1", keKelas: "ICU", keRuanganId: "icu", keRuanganNama: "ICU" }] }),
    ]);
    dal.listPenilaian.mockResolvedValue([nilai("Joko", "Keluar", true, null, "02:00", { jenisRuangan: "HCU" }), nilai("Siti", "Masuk", true, 1, "02:00"), nilai("Siti", "Keluar", true, null, "02:30")]);
    const { ruangan: [{ tanpaBed }] } = await layanan.papan(ICU, KINI);
    expect(tanpaBed.map(({ prioritas, siapKeluar }) => [prioritas, siapKeluar])).toEqual([[null, false], [null, false]]);
  });

  it("menandai penilaian yang belum dikonfirmasi dokter dan belum menyebut pasiennya siap keluar", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    dal.listPenilaian.mockResolvedValue([nilai("Joko", "Keluar", true, null, "02:00", { disetujuiAt: null })]);
    const { ruangan: [{ tanpaBed: [joko] }] } = await layanan.papan(ICU, KINI);
    expect(joko).toMatchObject({ siapKeluar: false, menungguDokter: true });
  });

  it("tidak mengirim diagnosis dan NIK", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko", { diagnosaMasuk: "Syok sepsis", pasien: { ...orang("Joko"), nik: "7371" } })]);
    expect(JSON.stringify(await layanan.papan(ICU, KINI))).not.toMatch(/sepsis|7371/);
  });

  it("menandai pasien IGD yang belum diadmisi dan hanya membukanya bagi petugas ICU", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko", { unit: "IGD" })]);
    const milik = async (siapa: Actor) => (await layanan.papan(siapa, KINI)).ruangan[0].tanpaBed[0];
    expect(await milik(ICU)).toMatchObject({ belumDiadmisi: true, bisaDibuka: true });
    expect(await milik(BANGSAL)).toMatchObject({ belumDiadmisi: true, bisaDibuka: false });
  });

  it("menggabungkan order admisi dan pasien pindahan, yang paling lama di atas", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu", { beds: [bed("b1", "Bed 1")] })]);
    dal.listAdmisi.mockResolvedValue([{ ...pasien("Siti"), asalMasuk: "Dari IGD", noKunjungan: "RI-1", sep: null, version: 4, waktuKunjungan: jam("03:00") }]);
    dal.listAlokasi.mockResolvedValue([alokasi("b1", "Siti", "Reserved")]);
    const pindah = (id: string, isi: object) => ({
      id, dariRuanganId: "melati", dariRuanganNama: "Melati", keRuanganId: "icu", keRuanganNama: "ICU", keBedKode: null, diajukanAt: jam("02:00"),
      kunjungan: { ...pasien(id), areaRawat: "RawatInap" }, ...isi,
    });
    dal.listPindah.mockResolvedValue([
      pindah("Joko", {}),
      pindah("Rina", { diajukanAt: jam("03:30"), dariRuanganNama: null, kunjungan: { ...pasien("Rina"), unit: "IGD", areaRawat: "IGD" } }),
      pindah("Tono", { dariRuanganId: "icu" }),
    ]);
    const { menunggu } = await layanan.papan(ICU, KINI);
    expect(menunggu.map(({ nama, asal, bedNama, cara, bisaDiterima }) => [nama, asal, bedNama, cara.jenis, bisaDiterima])).toEqual([
      ["Joko", "Melati", null, "pindah", true],
      ["Siti", "Dari IGD", "Bed 1", "admisi", true],
      ["Rina", "IGD", null, "pindah", false],
    ]);
    expect(menunggu[1].cara).toMatchObject({ kunjungan: { id: "Siti", version: 4, noKunjungan: "RI-1", unit: "RawatInap" } });
  });

  it("menolak petugas di luar rawat inap dan intensif", async () => {
    await expect(layanan.papan(petugas(["IGD"], ["IGD"]), KINI)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.listPasien).not.toHaveBeenCalled();
  });
});
