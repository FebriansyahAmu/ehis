import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";

vi.mock("@/lib/dal/intensif/papanDal", () => ({}));
vi.mock("@/lib/dal/master/rsProfilDal", () => ({}));
vi.mock("@/lib/dal/master/acuanObatDal", () => ({}));
vi.mock("@/lib/dal/batasTerapi/batasTerapiDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/services/dokterKunjungan/namaDpjp", () => ({ muatNamaDpjp: vi.fn() }));

import { susunPenilaiBatas, type PenilaiBatas } from "@/lib/services/obat/batasObatService";
import { makePapanService } from "./papanService";

const KINI = new Date("2026-12-31T04:00:00.000Z");
const jam = (teks: string) => new Date(`2026-12-31T${teks}:00.000Z`);

const dal = {
  listPasien: vi.fn(), listRuangan: vi.fn(), listAdmisi: vi.fn(), listPindah: vi.fn(),
  listAlokasi: vi.fn(), listRencana: vi.fn(), listOksigen: vi.fn(), pengukuranTerbaru: vi.fn(), terakhirDiukur: vi.fn(), listPenilaian: vi.fn(), listObat: vi.fn(),
  listAsalIgd: vi.fn(), listJenisBerkriteria: vi.fn(), listPerluKonfirmasi: vi.fn(),
};
const daftarRingkas = vi.fn();
const muatBatas = vi.fn<(kodeObat: readonly string[]) => Promise<PenilaiBatas>>(async () => susunPenilaiBatas(["HighAlert"], new Map()));
const layanan = makePapanService({
  dal: dal as never,
  muatBatas,
  daftarRingkas: daftarRingkas as never,
  namaDpjp: async () => (id) => (id ? `dr. ${id}` : null),
});

const petugas = (careUnits: string[], areaKerja: string[]) =>
  ({ pegawaiId: "p-1", isSuperuser: false, isGlobal: false, permissions: new Set(), careUnits, areaKerja }) as unknown as Actor;
const ICU = petugas(["RawatInap"], ["Intensif"]);
const BANGSAL = petugas(["RawatInap"], ["RawatInap"]);

const orang = (nama: string) => ({ nama, noRm: `RM-${nama}`, gender: "L", tanggalLahir: new Date("1970-05-01T00:00:00.000Z") });
const pasien = (id: string, isi: object = {}) => ({
  id, unit: "RawatInap", areaRawat: "Intensif", dpjpId: "Budi", patientId: `p-${id}`, pasien: orang(id), ruanganId: "icu", dilayaniAt: jam("01:00"),
  waktuKunjungan: jam("00:30"), kelas: "ICU", ventilasi: [], mutasi: [], ...isi,
});
const bed = (id: string, nama: string, status = "active") => ({ id, kode: id.toUpperCase(), nama, status });
const ruangan = (id: string, isi: object = {}) => ({ id, nama: id.toUpperCase(), locationType: "ICU", active: true, deletedAt: null, beds: [], ...isi });
const resep = (namaObat: string, kunjunganId: string, isi: object = {}, obat: object = {}) => ({
  kodeObat: namaObat, namaObat, kategori: "Keras", isHAM: false, rute: "Intravena", durasiHari: 1, instruksi: [], dihentikanAt: null, ...obat,
  order: { kunjunganId, status: "Selesai", createdAt: jam("01:00"), kunjungan: { unit: "RawatInap", areaRawat: "Intensif", status: "InService" }, ...isi },
});
const ukur = (kunjunganId: string, pada: string, isi: object) => ({
  kunjunganId, waktuObservasi: jam(pada), tdSistolik: null, tdDiastolik: null, nadi: null, respirasi: null, suhu: null, spo2: null, gcsEye: null, gcsVerbal: null,
  gcsMotor: null, skalaNyeri: null, statusKesadaran: null, beratBadan: null, tinggiBadan: null, tidakDinilai: {}, ...isi,
});
const alokasi = (bedId: string, kunjunganId: string, status = "Occupied") => ({ bedId, kunjunganId, status, kunjungan: { pasien: { nama: kunjunganId } } });

beforeEach(() => {
  muatBatas.mockClear();
  daftarRingkas.mockReset().mockResolvedValue([]);
  Object.values(dal).forEach((f) => f.mockReset().mockResolvedValue([]));
});

const nilai = (kunjunganId: string, arah: string, memenuhi: boolean, prioritas: number | null, pada: string, isi: object = {}) =>
  ({ kunjunganId, arah, jenisRuangan: "ICU", jawaban: null, mutasiId: null, memenuhi, prioritas, disetujuiAt: jam(pada), createdAt: jam(pada), ...isi });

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

  it("jadwal dan tanda di luar sasaran mengikuti rencana dokter dan instruksi oksigennya", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko"), pasien("Siti")]);
    dal.pengukuranTerbaru.mockResolvedValue([ukur("Joko", "03:30", { tdSistolik: 70, tdDiastolik: 40, spo2: 95 }), ukur("Siti", "03:30", { tdSistolik: 70, tdDiastolik: 40, spo2: 95 })]);
    dal.terakhirDiukur.mockResolvedValue([{ kunjunganId: "Joko", waktu: jam("03:30") }, { kunjunganId: "Siti", waktu: jam("03:30") }]);
    dal.listRencana.mockResolvedValue([{
      kunjunganId: "Joko", aksi: "Tetapkan", jedaMenit: 15, jedaPerawatMenit: null, mapMin: 65, mapMaks: null, rassMin: null, rassMaks: null, spo2Min: null, spo2Maks: null, tidalMin: null, tidalMaks: null, dorongMaks: null, createdAt: jam("02:00"),
    }]);
    dal.listOksigen.mockResolvedValue([{ kunjunganId: "Joko", instruksi: { target: "88-92" }, instruksiAt: jam("01:30"), berakhirAt: null, catatan: [{ jenis: "Mulai", waktu: jam("01:30") }] }]);
    const { ruangan: [{ tanpaBed }] } = await layanan.papan(ICU, KINI);
    const [joko, siti] = ["Joko", "Siti"].map((id) => tanpaBed.find((p) => p.kunjunganId === id));
    expect(joko).toMatchObject({
      pantauan: { lewatMenit: 15 },
      tandaVital: { map: { nilai: "50", luar: { tingkat: "kritis", ket: "Di bawah sasaran 65" } }, spo2: { luar: { tingkat: "waspada", ket: "Di atas sasaran 92" } } },
    });
    expect(siti).toMatchObject({ pantauan: { lewatMenit: 0 }, tandaVital: { map: { luar: null }, spo2: { luar: null } } });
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
    dal.pengukuranTerbaru.mockResolvedValue([ukur("Joko", "02:30", { spo2: 95 }), ukur("Joko", "02:00", { tdSistolik: 90, tdDiastolik: 60 })]);
    dal.terakhirDiukur.mockResolvedValue([{ kunjunganId: "Joko", waktu: jam("02:30") }]);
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
      tandaVital: {
        map: { nilai: "70", waktu: "2026-12-31T02:00:00.000Z" }, spo2: { nilai: "95", waktu: "2026-12-31T02:30:00.000Z" }, waktu: "2026-12-31T02:30:00.000Z",
      },
      pantauan: { jatuhTempoAt: "2026-12-31T03:30:00.000Z", lewatMenit: 30 },
      pindahKe: "Melati",
    });
  });

  it("obat dari kunjungan IGD yang sudah selesai hanya tampil sampai durasinya habis, sedangkan di bed intensif sampai dihentikan", async () => {
    const LAMA = new Date("2026-12-30T01:00:00.000Z");
    const igd = (areaRawat: string, status: string, isi: object = {}) => ({ kunjungan: { unit: "IGD", areaRawat, status }, ...isi });
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko", { unit: "IGD" })]);
    dal.listObat.mockResolvedValue([
      resep("Norepinefrin 4 mg", "Joko", igd("Intensif", "InService", { createdAt: LAMA })),
      resep("Epinefrin 1 mg", "Joko", igd("Intensif", "Completed", { createdAt: LAMA })),
      resep("Dopamin 200 mg", "Joko", igd("IGD", "InService", { createdAt: LAMA })),
      resep("Vasopresin 20 IU", "Joko", igd("Intensif", "Completed")),
    ]);
    expect((await layanan.papan(ICU, KINI)).ruangan[0].tanpaBed[0].vasoaktif).toEqual(["Norepinefrin", "Vasopresin"]);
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
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    dal.listObat.mockResolvedValue([resep("Parasetamol 500 mg", "Joko")]);
    await layanan.papan(ICU, KINI);
    expect(muatBatas).not.toHaveBeenCalled();
    dal.listObat.mockResolvedValue([resep("Parasetamol 500 mg", "Joko"), resep("Dopamin 200 mg", "Joko")]);
    await layanan.papan(ICU, KINI);
    expect(muatBatas).toHaveBeenCalledWith(["Dopamin 200 mg"]);
  });

  it("menandai pasien yang kembali dalam 72 jam sesudah keluar dari ruangan intensif", async () => {
    const pindah = (selesaiAt: string, dariKelas: string, keKelas: string) => ({ status: "Selesai", selesaiAt: new Date(selesaiAt), dariKelas, keKelas, keRuanganId: "icu", keRuanganNama: "ICU" });
    const masukPertama = pindah("2026-12-25T00:00:00.000Z", "Kelas_1", "ICU");
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([
      pasien("Joko", { dilayaniAt: new Date("2026-12-24T00:00:00.000Z"), mutasi: [masukPertama, pindah("2026-12-29T04:00:00.000Z", "ICU", "Kelas_1"), pindah("2026-12-31T02:00:00.000Z", "Kelas_1", "ICU")] }),
      pasien("Siti", { dilayaniAt: new Date("2026-12-24T00:00:00.000Z"), mutasi: [masukPertama] }),
    ]);
    const { ruangan: [{ tanpaBed }] } = await layanan.papan(ICU, KINI);
    expect(tanpaBed.map(({ nama, kembaliJam }) => [nama, kembaliJam])).toEqual([["Joko", 46], ["Siti", null]]);
  });

  it("menandai permintaan pasien yang keluar dari ruangan intensif saat kunjungannya masih IGD", async () => {
    dal.listPindah.mockResolvedValue([{
      id: "m-Joko", dariRuanganId: "melati", dariRuanganNama: "Melati", dariKelas: "Kelas_1", keRuanganId: "icu", keRuanganNama: "ICU", keKelas: "ICU", keBedKode: null,
      diajukanAt: jam("03:00"), lembarTransfer: null, kunjungan: pasien("Joko", { areaRawat: "RawatInap", kelas: "Kelas_1", dilayaniAt: jam("00:20"), waktuKunjungan: jam("00:20") }),
    }]);
    dal.listAsalIgd.mockResolvedValue([{ ranapId: "Joko", igd: {
      id: "igd-joko", dilayaniAt: new Date("2026-12-29T00:00:00.000Z"), waktuKunjungan: new Date("2026-12-29T00:00:00.000Z"), akhirRawat: jam("00:20"), ventilasi: [],
      mutasi: [
        { id: "m1", selesaiAt: new Date("2026-12-29T04:00:00.000Z"), dariKelas: null, keKelas: "ICU" },
        { id: "m2", selesaiAt: new Date("2026-12-30T08:00:00.000Z"), dariKelas: "ICU", keKelas: "Kelas_1" },
      ],
    } }]);
    const { menunggu: [joko] } = await layanan.papan(ICU, KINI);
    expect(joko.kembaliJam).toBe(20);
    expect(dal.listAsalIgd).toHaveBeenCalledWith(["Joko"]);
  });

  it("menampilkan prioritas dan kesiapan keluar dari penilaian yang terakhir", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko"), pasien("Siti"), pasien("Rahmat")]);
    dal.listPenilaian.mockResolvedValue([
      nilai("Joko", "Masuk", true, 1, "01:00"), nilai("Joko", "Keluar", true, null, "03:00"),
      nilai("Siti", "Keluar", true, null, "01:00"), nilai("Siti", "Masuk", true, 2, "03:00"),
    ]);
    const { ruangan: [{ tanpaBed }] } = await layanan.papan(ICU, KINI);
    expect(tanpaBed.map(({ nama, prioritas, siapKeluarMenit }) => [nama, prioritas, siapKeluarMenit])).toEqual([["Joko", 1, 60], ["Siti", 2, null], ["Rahmat", null, null]]);
  });

  it("tidak memakai penilaian dari ruangan lain atau perawatan intensif sebelumnya", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([
      pasien("Joko"),
      pasien("Siti", { mutasi: [{ status: "Selesai", selesaiAt: jam("03:00"), dariKelas: "Kelas_1", keKelas: "ICU", keRuanganId: "icu", keRuanganNama: "ICU" }] }),
    ]);
    dal.listPenilaian.mockResolvedValue([nilai("Joko", "Keluar", true, null, "02:00", { jenisRuangan: "HCU" }), nilai("Siti", "Masuk", true, 1, "02:00"), nilai("Siti", "Keluar", true, null, "02:30")]);
    const { ruangan: [{ tanpaBed }] } = await layanan.papan(ICU, KINI);
    expect(tanpaBed.map(({ prioritas, siapKeluarMenit }) => [prioritas, siapKeluarMenit])).toEqual([[null, null], [null, null]]);
  });

  it("menandai penilaian yang belum dikonfirmasi dokter dan belum menyebut pasiennya siap keluar", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    dal.listPenilaian.mockResolvedValue([nilai("Joko", "Keluar", true, null, "02:00", { disetujuiAt: null })]);
    const { ruangan: [{ tanpaBed: [joko] }] } = await layanan.papan(ICU, KINI);
    expect(joko).toMatchObject({ siapKeluarMenit: null, menungguDokter: true });
  });

  it("menandai kriteria yang belum diisi hanya bila kriteria ruangannya sudah berlaku", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko"), pasien("Siti"), pasien("Rahmat")]);
    dal.listPenilaian.mockResolvedValue([
      nilai("Joko", "Masuk", true, 1, "00:30", { jawaban: "Terima" }),
      { ...nilai("Siti", "Masuk", true, null, "00:30"), jawaban: "Terima", memenuhi: null },
    ]);
    const milik = async () => (await layanan.papan(ICU, KINI)).ruangan[0].tanpaBed.map(({ nama, kriteriaBelum, prioritas }) => [nama, kriteriaBelum, prioritas]);
    expect(await milik()).toEqual([["Joko", false, 1], ["Siti", false, null], ["Rahmat", false, null]]);
    dal.listJenisBerkriteria.mockResolvedValue(["ICU"]);
    expect(await milik()).toEqual([["Joko", false, 1], ["Siti", true, null], ["Rahmat", true, null]]);
  });

  it("tekanan palpasi dan nilai yang tidak terbaca tidak disebut belum diukur", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko"), pasien("Siti")]);
    dal.pengukuranTerbaru.mockResolvedValue([
      ukur("Joko", "02:30", { tdSistolik: 60, tidakDinilai: { td: "Palpasi", spo2: "Tidak_Terukur" } }),
      ukur("Siti", "02:30", { beratBadan: 60 }),
    ]);
    dal.terakhirDiukur.mockResolvedValue([{ kunjunganId: "Joko", waktu: jam("02:30") }]);
    const { ruangan: [{ tanpaBed }] } = await layanan.papan(ICU, KINI);
    const vital = new Map(tanpaBed.map((p) => [p.kunjunganId, p.tandaVital]));
    expect(vital.get("Joko")).toMatchObject({ map: { nilai: "TD 60/palpasi", alasan: null }, spo2: { nilai: null, alasan: "Tidak terbaca alat" } });
    expect(vital.get("Siti")).toBeNull();
  });
  it("data pasien yang diadmisi dari IGD dibaca sejak dari IGD", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    dal.listAsalIgd.mockResolvedValue([{ ranapId: "Joko", igd: {
      id: "igd-joko", dilayaniAt: jam("00:05"), waktuKunjungan: jam("00:05"), akhirRawat: jam("00:20"),
      ventilasi: [{ jenis: "Invasif", mulaiAt: jam("00:10") }],
      mutasi: [{ id: "m1", selesaiAt: new Date("2026-12-29T04:00:00.000Z"), dariKelas: null, keKelas: "ICU" }],
    } }]);
    dal.pengukuranTerbaru.mockResolvedValue([ukur("igd-joko", "00:15", { tdSistolik: 90, tdDiastolik: 60, spo2: 95 })]);
    dal.terakhirDiukur.mockResolvedValue([{ kunjunganId: "igd-joko", waktu: jam("00:15") }]);
    dal.listPenilaian.mockResolvedValue([nilai("igd-joko", "Masuk", true, 1, "00:10")]);
    const { ruangan: [{ tanpaBed: [joko] }] } = await layanan.papan(ICU, KINI);
    expect(joko).toMatchObject({ hariKe: 3, prioritas: 1, ventilator: { invasif: true }, tandaVital: { spo2: { nilai: "95" } } });
    expect(dal.listAsalIgd).toHaveBeenCalledWith(["Joko"]);
  });

  it("obat dari IGD dihitung sampai dokter menulis resep di rawat inap", async () => {
    dal.listRuangan.mockResolvedValue([ruangan("icu")]);
    dal.listPasien.mockResolvedValue([pasien("Joko")]);
    dal.listAsalIgd.mockResolvedValue([{ ranapId: "Joko", igd: { id: "igd-joko", dilayaniAt: jam("00:05"), waktuKunjungan: jam("00:05"), akhirRawat: jam("00:20"), ventilasi: [], mutasi: [] } }]);
    const vasoaktif = async (...obat: object[]) => {
      dal.listObat.mockResolvedValue([resep("Norepinefrin", "igd-joko"), ...obat]);
      return (await layanan.papan(ICU, KINI)).ruangan[0].tanpaBed[0].vasoaktif;
    };
    expect(await vasoaktif()).toEqual(["Norepinefrin"]);
    expect(await vasoaktif(resep("Dobutamin", "Joko", { status: "Dibatalkan" }))).toEqual(["Norepinefrin"]);
    expect(await vasoaktif(resep("Norepinefrin", "Joko", {}, { dihentikanAt: jam("03:00") }))).toEqual([]);
    expect(await vasoaktif(resep("Dobutamin", "Joko"))).toEqual(["Dobutamin"]);
  });

  it("dokter melihat keputusan yang menunggu konfirmasinya", async () => {
    dal.listPerluKonfirmasi.mockResolvedValue([{
      ...nilai("Joko", "Masuk", true, 1, "02:00", { disetujuiAt: null, jawaban: "Terima", darurat: false }), id: "n1", ruanganNama: "ICU", alasan: null, penilai: "Ns. Rina",
      kunjungan: { id: "Joko", pasien: orang("Joko") },
    }]);
    expect((await layanan.papan(ICU, KINI)).perluKonfirmasi).toEqual([{
      id: "n1", kunjunganId: "Joko", nama: "Joko", noRm: "RM-Joko", ruanganNama: "ICU", keputusan: "Diterima, prioritas 1", alasan: null, penilai: "Ns. Rina", dinilaiAt: "2026-12-31T02:00:00.000Z",
    }]);
    expect(dal.listPerluKonfirmasi).toHaveBeenCalledWith("p-1");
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
      id: `m-${id}`, dariRuanganId: "melati", dariRuanganNama: "Melati", dariKelas: "Kelas_1", keRuanganId: "icu", keRuanganNama: "ICU", keKelas: "ICU", keBedKode: null,
      diajukanAt: jam("02:00"), lembarTransfer: null,
      kunjungan: { ...pasien(id), areaRawat: "RawatInap" }, ...isi,
    });
    dal.listPindah.mockResolvedValue([
      pindah("Joko", {}),
      pindah("Rina", { diajukanAt: jam("03:30"), lembarTransfer: {}, dariRuanganNama: null, kunjungan: { ...pasien("Rina"), unit: "IGD", areaRawat: "IGD" } }),
      pindah("Tono", { dariRuanganId: "icu" }),
    ]);
    dal.listPenilaian.mockResolvedValue([
      { ...nilai("Joko", "Masuk", true, null, "02:30"), jawaban: "Tunda", mutasiId: "m-Joko", alasan: "Bed penuh", penilai: "Ns. Rina", dokter: "dr. Hendra" },
      { ...nilai("Siti", "Masuk", true, null, "02:30"), jawaban: "Terima", mutasiId: "m-lama", alasan: null, penilai: "Ns. Rina", dokter: "dr. Hendra" },
    ]);
    const daftar = async (siapa: Actor) => (await layanan.papan(siapa, KINI)).menunggu;
    const menunggu = await daftar(ICU);
    expect(menunggu.map(({ nama, asal, bedNama, mutasiId, lembarTransfer, jawaban }) => [nama, asal, bedNama, mutasiId, lembarTransfer, jawaban?.jawaban ?? null])).toEqual([
      ["Joko", "Melati", null, "m-Joko", false, "Tunda"],
      ["Siti", "Dari IGD", "Bed 1", null, null, null],
      ["Rina", "IGD", null, "m-Rina", true, null],
    ]);
    const boleh = (baris: typeof menunggu) => baris.map(({ perluJawaban, bisaMenjawab, bisaTiba }) => [perluJawaban, bisaMenjawab, bisaTiba]);
    expect(boleh(menunggu)).toEqual([[true, true, true], [true, true, true], [true, true, true]]);
    expect(boleh(await daftar(BANGSAL))).toEqual([[true, false, true], [true, false, true], [true, false, false]]);
  });

  it("menolak petugas di luar rawat inap dan intensif", async () => {
    await expect(layanan.papan(petugas(["IGD"], ["IGD"]), KINI)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dal.listPasien).not.toHaveBeenCalled();
  });
});
