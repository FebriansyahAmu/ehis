import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findLoket: vi.fn(),
  findPoliByLokasi: vi.fn(),
  listStatusByKunjungan: vi.fn(),
  pernahBerkunjung: vi.fn(),
  slotTanggal: vi.fn(),
}));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({}));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({
  findLoket: palsu.findLoket,
  findPoliByLokasi: palsu.findPoliByLokasi,
}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ pernahBerkunjung: palsu.pernahBerkunjung }));
vi.mock("@/lib/dal/resep/resepDal", () => ({ listStatusByKunjungan: palsu.listStatusByKunjungan }));
vi.mock("./slotHariIni", () => ({ slotTanggal: palsu.slotTanggal }));
vi.mock("./loketTujuan", () => ({ cariLoket: vi.fn() }));
vi.mock("./pelaku", () => ({ pelakuDari: async () => ({ nama: "Petugas A", userId: "u-1" }) }));
vi.mock("./mesinAntrean", () => ({ mesinAntrean: {} }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import type * as AntreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import type { Tx } from "@/lib/db/prisma";
import { makeAntreanKunjunganService } from "./antreanKunjunganService";
import type { MesinAntrean } from "./mesinAntrean";

const KINI = new Date("2026-12-23T02:30:00.000Z");
const ACTOR = { userId: "u-1" } as Actor;
const TX = {} as Tx;
const DAFTAR = {
  patientId: "p-1",
  ruanganId: "ruang-1",
  dpjpId: "dokter-1",
  penjaminTipe: "Umum",
} as Parameters<ReturnType<typeof makeAntreanKunjunganService>["daftarkan"]>[0];

const POLI = { id: "poli-1", kode: "INT", kodeBpjs: "INT", locationId: "ruang-1", aktif: true };

const antrean = (ubah: Partial<AntreanEntity> = {}): AntreanEntity =>
  ({
    id: "a-1",
    kodebooking: "261223ABCDEF",
    tanggal: new Date("2026-12-23T00:00:00.000Z"),
    status: "DilayaniAdmisi",
    awalan: "A",
    angka: 1,
    poliId: null,
    poli: null,
    poliAwalan: null,
    poliAngka: null,
    farmasiAwalan: null,
    farmasiAngka: null,
    farmasiLoketId: null,
    tasks: [],
    jenisPasien: "Lama",
    caraBayar: "BPJS",
    prioritas: false,
    dokterId: null,
    slotId: null,
    jenisKunjungan: null,
    pasien: null,
    kunjungan: null,
    ...ubah,
  }) as AntreanEntity;

const praktik = (id: string, jamMulai: string, jamSelesai: string) => ({
  slot: { id, hari: 3, jamMulai, jamSelesai, menitPerPasien: 10 },
  terpakai: { jkn: 2, nonJkn: 1 },
});

const antreanDal = {
  kunciByKodebooking: vi.fn(),
  findAktifPasien: vi.fn(),
  kunciByKunjungan: vi.fn(),
  nomorBerikut: vi.fn(),
};
const mesin = { langkah: vi.fn(), langkahWajib: vi.fn(), ambilNomor: vi.fn(), perbarui: vi.fn() };
const cariLoket = vi.fn();
const service = makeAntreanKunjunganService({
  cariLoket,
  clock: fixedClock(KINI),
  mesin: mesin as unknown as MesinAntrean,
  antreanDal: antreanDal as unknown as typeof AntreanDal,
});
const tautkan = (data = DAFTAR) =>
  service.daftarkan({ ...data, kodebooking: "261223ABCDEF" }, KINI, ACTOR, TX);
const tanpaKode = (data = DAFTAR, waktu = KINI) => service.daftarkan(data, waktu, ACTOR, TX);
const patchDaftar = () => mesin.langkahWajib.mock.calls[0][4].patch;

beforeEach(() => {
  vi.resetAllMocks();
  antreanDal.kunciByKodebooking.mockResolvedValue(antrean());
  antreanDal.kunciByKunjungan.mockResolvedValue(antrean());
  antreanDal.findAktifPasien.mockResolvedValue(null);
  antreanDal.nomorBerikut.mockResolvedValue(7);
  mesin.ambilNomor.mockImplementation(async (data: Partial<AntreanEntity>) =>
    antrean({ ...data, tanggal: new Date("2026-12-23T00:00:00.000Z"), kodebooking: "261223OTOMAT", status: "Booked" }),
  );
  mesin.langkah.mockImplementation(async (a: AntreanEntity) => a);
  palsu.findPoliByLokasi.mockResolvedValue(POLI);
  palsu.pernahBerkunjung.mockResolvedValue(true);
  palsu.slotTanggal.mockResolvedValue([praktik("pagi", "08:00", "12:00"), praktik("siang", "13:00", "15:00")]);
});

describe("daftarkan dengan nomor antrean", () => {
  it("nomor loket tetap, nomor poli baru diambil dari urutan polinya", async () => {
    await expect(tautkan()).resolves.toBe("261223ABCDEF");
    expect(antreanDal.nomorBerikut).toHaveBeenCalledWith(new Date("2026-12-23T00:00:00.000Z"), "INT", TX);
    expect(patchDaftar()).toMatchObject({ poliAwalan: "INT", poliAngka: 7 });
    expect(patchDaftar()).not.toHaveProperty("awalan");
  });

  it("nomor dari anjungan yang sudah berkode poli itu dipakai terus", async () => {
    antreanDal.kunciByKodebooking.mockResolvedValue(antrean({ awalan: "INT", angka: 3 }));
    await tautkan();
    expect(patchDaftar()).toMatchObject({ poliAwalan: "INT", poliAngka: 3 });
    expect(antreanDal.nomorBerikut).not.toHaveBeenCalled();
  });

  it("poli diganti di loket → nomornya mengikuti poli yang baru", async () => {
    antreanDal.kunciByKodebooking.mockResolvedValue(antrean({ awalan: "BED", angka: 3, poliId: "poli-2" }));
    await tautkan();
    expect(patchDaftar()).toMatchObject({ poliAwalan: "INT", poliAngka: 7 });
  });

  it("mengisi pasien, poli, dokter, dan jadwal yang sedang berjalan", async () => {
    await tautkan();
    expect(mesin.langkahWajib).toHaveBeenCalledWith(expect.anything(), "daftarPoli", expect.anything(), TX, expect.anything());
    expect(patchDaftar()).toMatchObject({
      pasienId: "p-1",
      poliId: "poli-1",
      dokterId: "dokter-1",
      slotId: "pagi",
      estimasiAt: KINI,
      caraBayar: "Umum",
    });
  });

  it("jadwal yang sudah dipegang tidak dicari ulang selama dokternya sama", async () => {
    antreanDal.kunciByKodebooking.mockResolvedValue(antrean({ poliId: "poli-1", dokterId: "dokter-1", slotId: "subuh" }));
    await tautkan();
    expect(palsu.slotTanggal).not.toHaveBeenCalled();
    expect(patchDaftar()).not.toHaveProperty("slotId");
    expect(patchDaftar()).not.toHaveProperty("estimasiAt");
  });

  it("dokter diganti di loket → jadwal dan perkiraan jam ikut dihitung ulang", async () => {
    antreanDal.kunciByKodebooking.mockResolvedValue(antrean({ poliId: "poli-1", dokterId: "dokter-9", slotId: "lama" }));
    palsu.slotTanggal.mockResolvedValue([praktik("siang", "13:00", "15:00")]);
    await tautkan();
    expect(patchDaftar()).toMatchObject({ slotId: "siang", estimasiAt: new Date("2026-12-23T06:30:00.000Z") });
  });

  it("DPJP tidak dikirim → dokter pilihan di anjungan dipertahankan", async () => {
    antreanDal.kunciByKodebooking.mockResolvedValue(antrean({ poliId: "poli-1", dokterId: "dokter-9", slotId: "pagi" }));
    await tautkan({ ...DAFTAR, dpjpId: undefined });
    expect(patchDaftar().dokterId).toBe("dokter-9");
  });

  it.each([
    ["antrean belum punya dokter", {}],
    ["polinya diganti", { poliId: "poli-9", dokterId: "dokter-9", slotId: "pagi" }],
  ])("DPJP wajib dikirim bila %s", async (_, ubah) => {
    antreanDal.kunciByKodebooking.mockResolvedValue(antrean(ubah));
    await expect(tautkan({ ...DAFTAR, dpjpId: undefined })).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("DPJP"),
    });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("dokter tanpa jadwal hari itu tetap terdaftar tanpa jadwal", async () => {
    palsu.slotTanggal.mockResolvedValue([]);
    await tautkan();
    expect(patchDaftar()).toMatchObject({ dokterId: "dokter-1", slotId: null, estimasiAt: null });
  });

  it("menolak poli yang belum diatur di Pengaturan antrean", async () => {
    palsu.findPoliByLokasi.mockResolvedValue(null);
    await expect(tautkan()).rejects.toMatchObject({ code: "VALIDATION" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it.each([
    ["antrean milik pasien lain", { pasien: { id: "p-2" } }, "CONFLICT"],
    ["antrean sudah dipakai kunjungan lain", { kunjungan: { id: "k-9" } }, "CONFLICT"],
    ["tanggal berbeda", { tanggal: new Date("2026-12-22T00:00:00.000Z") }, "VALIDATION"],
  ])("menolak %s", async (_, ubah, code) => {
    antreanDal.kunciByKodebooking.mockResolvedValue(antrean(ubah as Partial<AntreanEntity>));
    await expect(tautkan()).rejects.toMatchObject({ code });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("menolak pasien yang masih punya antrean lain hari itu", async () => {
    antreanDal.findAktifPasien.mockResolvedValue(antrean({ id: "a-2", awalan: "JAN", angka: 3 }));
    await expect(tautkan()).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("JAN-03") });
  });

  it("menolak kode booking yang tidak ada", async () => {
    antreanDal.kunciByKodebooking.mockResolvedValue(null);
    await expect(tautkan()).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("daftarkan tanpa nomor antrean", () => {
  const nomorPoliLain = (id: string, nama: string) =>
    antrean({ status: "Booked", awalan: "JAN", angka: 3, poliId: id, poli: { id, location: { nama } } } as Partial<AntreanEntity>);

  it("menerbitkan nomor poli untuk pasien yang belum punya antrean", async () => {
    await expect(tanpaKode()).resolves.toBe("261223OTOMAT");
    expect(mesin.ambilNomor.mock.calls[0][0]).toMatchObject({
      tanggal: "2026-12-23",
      sumber: "Onsite",
      jenisPasien: "Lama",
      pasienId: "p-1",
      poliId: "poli-1",
      awalan: "INT",
      angka: 7,
    });
    expect(patchDaftar()).toMatchObject({ poliAwalan: "INT", poliAngka: 7, dokterId: "dokter-1" });
    expect(antreanDal.nomorBerikut).toHaveBeenCalledTimes(1);
  });

  it("memakai nomor loket yang masih dipegang pasien", async () => {
    antreanDal.findAktifPasien.mockResolvedValue(antrean({ status: "MenungguAdmisi" }));
    await expect(tanpaKode()).resolves.toBe("261223ABCDEF");
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
    expect(patchDaftar()).toMatchObject({ poliAwalan: "INT", poliAngka: 7 });
  });

  it("pasien yang belum pernah berkunjung dicatat sebagai pasien baru", async () => {
    palsu.pernahBerkunjung.mockResolvedValue(false);
    await tanpaKode();
    expect(palsu.pernahBerkunjung).toHaveBeenCalledWith("p-1", TX);
    expect(mesin.ambilNomor.mock.calls[0][0].jenisPasien).toBe("Baru");
  });

  it("memakai nomor anjungan untuk poli yang sama", async () => {
    antreanDal.findAktifPasien.mockResolvedValue(nomorPoliLain("poli-1", "Poli Penyakit Dalam"));
    await expect(tanpaKode()).resolves.toBe("261223ABCDEF");
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });

  it("nomor untuk poli lain tidak diambil alih", async () => {
    antreanDal.findAktifPasien.mockResolvedValue(nomorPoliLain("poli-2", "Poli Jantung"));
    await expect(tanpaKode()).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/JAN-03.*Poli Jantung/),
    });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it.each([
    ["polinya dilaporkan ke BPJS", POLI, "Umum"],
    ["pasiennya BPJS", { ...POLI, kodeBpjs: null }, "BPJS_PBI"],
  ])("DPJP wajib bila %s", async (_, poli, penjaminTipe) => {
    palsu.findPoliByLokasi.mockResolvedValue(poli);
    await expect(tanpaKode({ ...DAFTAR, dpjpId: undefined, penjaminTipe } as typeof DAFTAR)).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("DPJP"),
    });
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });

  it("DPJP boleh kosong di poli yang tidak dilaporkan, nomornya terbit tanpa jadwal dokter", async () => {
    palsu.findPoliByLokasi.mockResolvedValue({ ...POLI, kodeBpjs: null });
    await tanpaKode({ ...DAFTAR, dpjpId: undefined });
    expect(patchDaftar()).toMatchObject({ dokterId: null, slotId: null, estimasiAt: null, poliAngka: 7 });
    expect(palsu.slotTanggal).not.toHaveBeenCalled();
  });

  it.each([
    ["pasien sudah menunggu di poli lain", { status: "MenungguPoli" }],
    ["antreannya sudah punya kunjungan", { status: "Booked", kunjungan: { id: "k-9" } }],
  ])("tidak menerbitkan nomor kedua bila %s", async (_, ubah) => {
    antreanDal.findAktifPasien.mockResolvedValue(antrean(ubah as Partial<AntreanEntity>));
    await expect(tanpaKode()).resolves.toBeUndefined();
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it.each([
    ["belum diatur", null],
    ["tidak menerima antrean", { ...POLI, aktif: false }],
  ])("poli yang %s tetap bisa didaftari tanpa nomor", async (_, poli) => {
    palsu.findPoliByLokasi.mockResolvedValue(poli);
    await expect(tanpaKode()).resolves.toBeUndefined();
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });

  it("kunjungan untuk hari lain tidak mendapat nomor hari ini", async () => {
    await expect(tanpaKode(DAFTAR, new Date("2026-12-24T02:30:00.000Z"))).resolves.toBeUndefined();
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });
});

describe("ikutiPenjamin", () => {
  const RUJUKAN = { noRujukan: "R-1", asalRujukan: "Faskes1" };
  const KONTROL = { jenisKunjungan: 3, nomorReferensi: "SK-1" };
  const ganti = async (data: object, semula: Partial<AntreanEntity> = {}) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean(semula));
    await service.ikutiPenjamin("k-1", data as Parameters<typeof service.ikutiPenjamin>[1], ACTOR, TX);
    return mesin.perbarui.mock.calls[0]?.[2];
  };

  it("menjadi BPJS dengan rujukan → cara bayar dan nomor rujukan ikut berubah", async () => {
    expect(await ganti({ penjaminTipe: "BPJS_PBI", rujukan: RUJUKAN })).toEqual({
      caraBayar: "BPJS",
      jenisKunjungan: 1,
      nomorReferensi: "R-1",
    });
  });

  it("menjadi Umum → rujukan BPJS dikosongkan", async () => {
    expect(await ganti({ penjaminTipe: "Umum" }, KONTROL)).toEqual({
      caraBayar: "Umum",
      jenisKunjungan: null,
      nomorReferensi: null,
    });
  });

  it("surat kontrol yang sudah bernomor tidak ditimpa rujukan", async () => {
    expect(await ganti({ penjaminTipe: "BPJS_PBI", rujukan: RUJUKAN }, KONTROL)).toEqual({ caraBayar: "BPJS" });
  });

  it("kontrol tanpa nomor surat memakai rujukannya", async () => {
    const patch = await ganti({ penjaminTipe: "BPJS_PBI", rujukan: RUJUKAN }, { jenisKunjungan: 3, nomorReferensi: null });
    expect(patch).toMatchObject({ jenisKunjungan: 1, nomorReferensi: "R-1" });
  });

  it("kunjungan tanpa antrean dilewati", async () => {
    antreanDal.kunciByKunjungan.mockResolvedValue(null);
    await service.ikutiPenjamin("k-1", { penjaminTipe: "Umum" }, ACTOR, TX);
    expect(mesin.perbarui).not.toHaveBeenCalled();
  });
});

describe("ikutiKunjungan", () => {
  const aksiDijalankan = () => mesin.langkah.mock.calls.map((c) => c[1]);
  const selesai = async (ubah: Partial<AntreanEntity> = {}, resep = ["Menunggu"]) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean({ status: "DilayaniPoli", ...ubah }));
    palsu.listStatusByKunjungan.mockResolvedValue(resep);
    await service.ikutiKunjungan("k-1", "complete", ACTOR, TX);
    return mesin.langkah.mock.calls[0]?.[4]?.patch;
  };

  beforeEach(() => cariLoket.mockResolvedValue({ id: "f-1", huruf: "G" }));

  it.each([
    ["call", "panggilPoli"],
    ["recall", "panggilPoli"],
    ["receive", "layaniPoli"],
    ["reopen", "bukaLagi"],
    ["cancel", "batal"],
  ] as const)("%s → %s", async (aksi, hasil) => {
    await service.ikutiKunjungan("k-1", aksi, ACTOR, TX);
    expect(aksiDijalankan()).toEqual([hasil]);
  });

  it.each([
    [[], ["selesaiPoli"]],
    [["Selesai"], ["selesaiPoli"]],
    [["Menunggu"], ["keFarmasi"]],
    [["Ditelaah"], ["keFarmasi", "layaniFarmasi"]],
  ])("selesai dengan resep %j → %j", async (status, aksi) => {
    await selesai({}, status);
    expect(aksiDijalankan()).toEqual(aksi);
  });

  it("selesai di poli dengan resep berjalan menerbitkan nomor loket farmasi", async () => {
    expect(await selesai()).toEqual({ farmasiAwalan: "G", farmasiAngka: 7, farmasiLoketId: "f-1" });
    expect(cariLoket.mock.calls[0][0]).toMatchObject({ layanan: "Farmasi", kelompok: "BPJS", tanggal: "2026-12-23" });
    expect(antreanDal.nomorBerikut).toHaveBeenCalledWith(new Date("2026-12-23T00:00:00.000Z"), "G", TX);
  });

  it("pasien prioritas dicarikan loket prioritas", async () => {
    await selesai({ prioritas: true });
    expect(cariLoket.mock.calls[0][0]).toMatchObject({ kelompok: "Prioritas" });
  });

  it.each([
    ["sudah punya nomor farmasi", { farmasiAwalan: "G", farmasiAngka: 2, farmasiLoketId: "f-1" }],
    ["kunjungannya dari hari sebelumnya", { tanggal: new Date("2026-12-22T00:00:00.000Z") }],
  ])("nomor baru tidak diambil bila %s", async (_, ubah) => {
    palsu.findLoket.mockResolvedValue({ id: "f-1" });
    expect(await selesai(ubah)).toEqual({});
    expect(cariLoket).not.toHaveBeenCalled();
    expect(antreanDal.nomorBerikut).not.toHaveBeenCalled();
  });

  it("loket farmasi sebelumnya sudah dihapus → dapat nomor di loket yang masih ada", async () => {
    palsu.findLoket.mockResolvedValue(null);
    const patch = await selesai({ farmasiAwalan: "H", farmasiAngka: 2, farmasiLoketId: "f-2" });
    expect(patch).toEqual({ farmasiAwalan: "G", farmasiAngka: 7, farmasiLoketId: "f-1" });
  });

  it("tanpa loket farmasi yang menerima nomor, pasien tetap diteruskan ke farmasi", async () => {
    cariLoket.mockResolvedValue(null);
    expect(await selesai()).toEqual({ farmasiAwalan: null, farmasiAngka: null, farmasiLoketId: null });
    expect(aksiDijalankan()).toEqual(["keFarmasi"]);
  });

  it("tanpa resep berjalan atau belum dilayani di poli, nomor farmasi tidak terbit", async () => {
    await selesai({}, []);
    await selesai({ status: "MenungguPoli" });
    expect(antreanDal.nomorBerikut).not.toHaveBeenCalled();
    expect(aksiDijalankan()).toEqual(["selesaiPoli"]);
  });

  it.each([
    ["harinya sudah lewat", { tanggal: new Date("2026-12-22T00:00:00.000Z") }, null],
    ["pasien sudah punya antrean aktif lain", { pasien: { id: "p-1" } }, antrean({ id: "a-2" })],
  ])("batal selesai tidak membuka antrean bila %s", async (_, ubah, aktif) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean(ubah as Partial<AntreanEntity>));
    antreanDal.findAktifPasien.mockResolvedValue(aktif);
    await service.ikutiKunjungan("k-1", "reopen", ACTOR, TX);
    expect(mesin.langkah).not.toHaveBeenCalled();
  });

  it("kunjungan tanpa antrean dan aksi yang tidak terkait dilewati", async () => {
    await service.ikutiKunjungan("k-1", "checkIn", ACTOR, TX);
    antreanDal.kunciByKunjungan.mockResolvedValue(null);
    await service.ikutiKunjungan("k-1", "call", ACTOR, TX);
    expect(mesin.langkah).not.toHaveBeenCalled();
  });
});

describe("ikutiResep", () => {
  it.each([
    [["Ditelaah"], "layaniFarmasi"],
    [["Selesai"], "selesaiFarmasi"],
    [["Dibatalkan"], "tutupFarmasi"],
  ])("resep %j → %s", async (status, aksi) => {
    palsu.listStatusByKunjungan.mockResolvedValue(status);
    await service.ikutiResep("k-1", ACTOR, TX);
    expect(mesin.langkah).toHaveBeenCalledWith(expect.anything(), aksi, expect.anything(), TX);
  });

  it.each([
    ["obatnya sudah disiapkan → tetap di loket", [{ taskid: 6 }], []],
    ["dipanggil sebelum telaah → siap dipanggil lagi", [{ taskid: 5 }], ["layaniFarmasi"]],
  ])("pasien sedang dipanggil, %s", async (_, tasks, aksi) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(
      antrean({ status: "DipanggilFarmasi", tasks: tasks as AntreanEntity["tasks"] }),
    );
    palsu.listStatusByKunjungan.mockResolvedValue(["Selesai", "Ditelaah"]);
    await service.ikutiResep("k-1", ACTOR, TX);
    expect(mesin.langkah.mock.calls.map((c) => c[1])).toEqual(aksi);
  });

  it("resep yang masih menunggu telaah belum mengubah antrean", async () => {
    palsu.listStatusByKunjungan.mockResolvedValue(["Menunggu"]);
    await service.ikutiResep("k-1", ACTOR, TX);
    expect(mesin.langkah).not.toHaveBeenCalled();
  });
});
