import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  poliUntukLokasi: vi.fn(),
  listStatusByKunjungan: vi.fn(),
  listBerjalan: vi.fn(),
  listKodeDepoPos: vi.fn(),
  pernahBerkunjung: vi.fn(),
  slotTanggal: vi.fn(),
  listHariPraktik: vi.fn(),
}));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ pernahBerkunjung: palsu.pernahBerkunjung }));
vi.mock("@/lib/dal/master/jadwalDokterDal", () => ({ listHariPraktik: palsu.listHariPraktik }));
vi.mock("@/lib/dal/antrean/pengaturanDal", () => ({ listKodeDepoPos: palsu.listKodeDepoPos }));
vi.mock("@/lib/dal/resep/resepDal", () => ({
  listStatusByKunjungan: palsu.listStatusByKunjungan,
  listBerjalan: palsu.listBerjalan,
}));
vi.mock("./poliAntrean", () => ({ poliUntukLokasi: palsu.poliUntukLokasi }));
vi.mock("./slotHariIni", () => ({ slotTanggal: palsu.slotTanggal }));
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

const POLI = {
  id: "poli-1",
  kode: "INT",
  kodeBpjs: "INT",
  locationId: "ruang-1",
  aktif: true,
  location: { nama: "Poli Penyakit Dalam" },
};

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
    farmasiAngka: null,
    tasks: [],
    riwayat: [],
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
  listMilikPasien: vi.fn(),
  kunciByKunjungan: vi.fn(),
  kunciPasien: vi.fn(),
  nomorBerikut: vi.fn(),
};
const mesin = { langkah: vi.fn(), langkahWajib: vi.fn(), ambilNomor: vi.fn(), perbarui: vi.fn() };
const service = makeAntreanKunjunganService({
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
  antreanDal.kunciByKunjungan.mockResolvedValue(antrean({ status: "MenungguPoli" }));
  antreanDal.listMilikPasien.mockResolvedValue([]);
  antreanDal.nomorBerikut.mockResolvedValue(7);
  mesin.ambilNomor.mockImplementation(async (data: Partial<AntreanEntity>) =>
    antrean({
      ...data,
      tanggal: new Date(`${data.tanggal}T00:00:00.000Z`),
      kodebooking: "261223OTOMAT",
      status: "Booked",
    }),
  );
  mesin.langkah.mockImplementation(async (a: AntreanEntity) => a);
  palsu.poliUntukLokasi.mockResolvedValue(POLI);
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
    expect(palsu.listHariPraktik).not.toHaveBeenCalled();
  });

  it("menolak tujuan yang bukan poliklinik", async () => {
    palsu.poliUntukLokasi.mockResolvedValue(null);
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

  it.each([
    ["nomor lain di loket admisi", { status: "MenungguAdmisi", poliId: "poli-2" }],
    ["booking untuk poli yang sama", { status: "Booked", poliId: "poli-1" }],
  ])("menolak pasien yang masih memegang %s", async (_, ubah) => {
    antreanDal.listMilikPasien.mockResolvedValue([antrean(), antrean({ id: "a-2", awalan: "JAN", angka: 3, ...ubah })]);
    await expect(tautkan()).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("JAN-03") });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("booking untuk poli lain tidak menghalangi pendaftaran", async () => {
    antreanDal.listMilikPasien.mockResolvedValue([antrean({ id: "a-2", status: "Booked", poliId: "poli-2" })]);
    await expect(tautkan()).resolves.toBe("261223ABCDEF");
  });

  it("menolak kode booking yang tidak ada", async () => {
    antreanDal.kunciByKodebooking.mockResolvedValue(null);
    await expect(tautkan()).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("daftarkan tanpa nomor antrean", () => {
  const nomorPoli = (id: string, nama: string, status = "Booked") =>
    antrean({ id: `a-${id}`, status, awalan: "JAN", angka: 3, poliId: id, poli: { id, location: { nama } } } as Partial<AntreanEntity>);
  const memegang = (...nomor: AntreanEntity[]) => antreanDal.listMilikPasien.mockResolvedValue(nomor);

  it("menerbitkan nomor poli untuk pasien yang belum punya antrean", async () => {
    await expect(tanpaKode()).resolves.toBe("261223OTOMAT");
    expect(mesin.ambilNomor.mock.calls[0][0]).toMatchObject({
      tanggal: "2026-12-23",
      sumber: "Loket",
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
    memegang(antrean({ status: "MenungguAdmisi" }));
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

  it("memakai nomor untuk poli yang sama, booking poli lain dibiarkan", async () => {
    memegang(nomorPoli("poli-2", "Poli Jantung"), nomorPoli("poli-1", "Poli Penyakit Dalam"));
    await expect(tanpaKode()).resolves.toBe("261223ABCDEF");
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
    expect(mesin.langkahWajib.mock.calls[0][0]).toMatchObject({ poliId: "poli-1" });
  });

  it("booking untuk poli lain tidak menghalangi nomor baru", async () => {
    memegang(nomorPoli("poli-2", "Poli Jantung"));
    await expect(tanpaKode()).resolves.toBe("261223OTOMAT");
  });

  it("nomor loket untuk poli lain tidak diambil alih", async () => {
    memegang(nomorPoli("poli-2", "Poli Jantung", "MenungguAdmisi"));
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
    palsu.poliUntukLokasi.mockResolvedValue(poli);
    await expect(tanpaKode({ ...DAFTAR, dpjpId: undefined, penjaminTipe } as typeof DAFTAR)).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("DPJP"),
    });
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });

  it("DPJP boleh kosong di poli yang tidak dilaporkan, nomornya terbit tanpa jadwal dokter", async () => {
    palsu.poliUntukLokasi.mockResolvedValue({ ...POLI, kodeBpjs: null });
    await tanpaKode({ ...DAFTAR, dpjpId: undefined });
    expect(patchDaftar()).toMatchObject({ dokterId: null, slotId: null, estimasiAt: null, poliAngka: 7 });
    expect(palsu.slotTanggal).not.toHaveBeenCalled();
  });

  it("yang diperiksa hanya nomor yang belum didaftarkan, jadi kunjungan kedua hari itu mendapat nomor", async () => {
    await tanpaKode();
    expect(antreanDal.listMilikPasien.mock.calls[0][2]).toEqual([
      "Booked",
      "MenungguAdmisi",
      "DipanggilAdmisi",
      "DilayaniAdmisi",
    ]);
  });

  it.each([
    ["dengan DPJP", DAFTAR],
    ["pasien BPJS tanpa DPJP", { ...DAFTAR, dpjpId: undefined, penjaminTipe: "BPJS_PBI" } as typeof DAFTAR],
  ])("poli yang tidak ditawarkan di anjungan tetap mendapat nomor lewat loket, %s", async (_, data) => {
    palsu.poliUntukLokasi.mockResolvedValue({ ...POLI, aktif: false });
    await expect(tanpaKode(data)).resolves.toBe("261223OTOMAT");
  });

  it("nomor yang dipegang diperiksa sesudah data pasiennya dikunci", async () => {
    await tanpaKode();
    expect(antreanDal.kunciPasien).toHaveBeenCalledWith("p-1", TX);
    expect(antreanDal.kunciPasien.mock.invocationCallOrder[0]).toBeLessThan(
      antreanDal.listMilikPasien.mock.invocationCallOrder[0],
    );
  });

  it("tujuan yang bukan poliklinik tetap bisa didaftari tanpa nomor", async () => {
    palsu.poliUntukLokasi.mockResolvedValue(null);
    await expect(tanpaKode()).resolves.toBeUndefined();
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });

  it("kunjungan yang harinya sudah lewat tidak mendapat nomor", async () => {
    await expect(tanpaKode(DAFTAR, new Date("2026-12-22T02:30:00.000Z"))).resolves.toBeUndefined();
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
  });
});

describe("daftarkan untuk hari lain", () => {
  const BESOK = new Date("2026-12-24T02:30:00.000Z");
  const TANGGAL_BESOK = new Date("2026-12-24T00:00:00.000Z");

  it("menerbitkan nomor dari urutan hari itu, statusnya tetap booking", async () => {
    await expect(tanpaKode(DAFTAR, BESOK)).resolves.toBe("261223OTOMAT");
    expect(antreanDal.nomorBerikut).toHaveBeenCalledWith(TANGGAL_BESOK, "INT", TX);
    expect(mesin.ambilNomor.mock.calls[0][0]).toMatchObject({ tanggal: "2026-12-24", awalan: "INT", angka: 7 });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
    expect(mesin.perbarui.mock.calls[0].slice(1, 3)).toEqual([
      "jadwalkan",
      expect.objectContaining({ pasienId: "p-1", poliId: "poli-1", poliAwalan: "INT", poliAngka: 7, slotId: "pagi" }),
    ]);
  });

  it("hari di luar jadwal dokter ditolak dengan menyebut hari praktiknya", async () => {
    palsu.slotTanggal.mockResolvedValue([]);
    palsu.listHariPraktik.mockResolvedValue([1, 3]);
    await expect(tanpaKode(DAFTAR, BESOK)).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringContaining("Poli Penyakit Dalam hari Senin, Rabu"),
    });
    expect(mesin.perbarui).not.toHaveBeenCalled();
  });

  it("dokter yang jadwalnya belum diisi tetap bisa dipilih", async () => {
    palsu.slotTanggal.mockResolvedValue([]);
    palsu.listHariPraktik.mockResolvedValue([]);
    await expect(tanpaKode(DAFTAR, BESOK)).resolves.toBe("261223OTOMAT");
    expect(mesin.perbarui.mock.calls[0][2]).toMatchObject({ dokterId: "dokter-1", slotId: null });
  });

  it("yang diperiksa nomor pasien di hari itu, bukan nomor hari ini", async () => {
    await tanpaKode(DAFTAR, BESOK);
    expect(antreanDal.listMilikPasien).toHaveBeenCalledWith("p-1", TANGGAL_BESOK, expect.anything(), TX);
  });

  it("booking Mobile JKN di hari itu dipakai, tidak dibuat nomor kedua", async () => {
    antreanDal.listMilikPasien.mockResolvedValue([
      antrean({ status: "Booked", tanggal: TANGGAL_BESOK, poliId: "poli-1", awalan: "INT", angka: 2 }),
    ]);
    await expect(tanpaKode(DAFTAR, BESOK)).resolves.toBe("261223ABCDEF");
    expect(mesin.ambilNomor).not.toHaveBeenCalled();
    expect(mesin.perbarui.mock.calls[0][2]).toMatchObject({ poliAwalan: "INT", poliAngka: 2 });
  });
});

describe("ikutiPenjamin", () => {
  const RUJUKAN = { noRujukan: "R-1", asalRujukan: "Faskes1" };
  const KONTROL = { jenisKunjungan: 3, nomorReferensi: "SK-1" };
  const ganti = async (data: object, semula: Partial<AntreanEntity> = {}) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean({ status: "MenungguPoli", ...semula }));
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

  it("booking yang sedang diurus di loket diteruskan ke poli begitu penjaminnya disimpan", async () => {
    await ganti({ penjaminTipe: "BPJS_PBI", rujukan: RUJUKAN }, { status: "DilayaniAdmisi" });
    expect(mesin.perbarui).not.toHaveBeenCalled();
    expect(mesin.langkahWajib.mock.calls[0][1]).toBe("daftarPoli");
    expect(patchDaftar()).toMatchObject({ caraBayar: "BPJS", nomorReferensi: "R-1" });
  });

  it("booking yang belum check-in tetap menunggu pasiennya datang", async () => {
    expect(await ganti({ penjaminTipe: "Umum" }, { status: "Booked" })).toMatchObject({ caraBayar: "Umum" });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("kunjungan tanpa antrean dilewati", async () => {
    antreanDal.kunciByKunjungan.mockResolvedValue(null);
    await service.ikutiPenjamin("k-1", { penjaminTipe: "Umum" }, ACTOR, TX);
    expect(mesin.perbarui).not.toHaveBeenCalled();
  });
});

const aksiDijalankan = () => [...mesin.langkah.mock.calls, ...mesin.langkahWajib.mock.calls].map((c) => c[1]);

describe("ikutiKunjungan", () => {
  const KELUAR = new Date("2026-12-23T03:05:00.000Z");
  const selesai = async (ubah: Partial<AntreanEntity> = {}, resep = ["Menunggu"]) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean({ status: "DilayaniPoli", ...ubah }));
    palsu.listStatusByKunjungan.mockResolvedValue(resep);
    await service.ikutiKunjungan("k-1", "complete", ACTOR, TX, { waktu: KELUAR });
  };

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

  it.each([
    ["langsung pulang", [], [["selesaiPoli", KELUAR]]],
    ["lanjut ke farmasi", ["Ditelaah"], [["keFarmasi", KELUAR], ["layaniFarmasi", undefined]]],
  ])("waktu keluar hanya dipakai untuk langkah selesai di poli, %s", async (_, resep, langkah) => {
    await selesai({}, resep);
    const panggilan = [...mesin.langkah.mock.calls, ...mesin.langkahWajib.mock.calls];
    expect(panggilan.map(([, aksi, , , opsi]) => [aksi, opsi?.waktu])).toEqual(langkah);
  });

  it("nomor farmasi tidak terbit sendiri saat kunjungan selesai", async () => {
    await selesai();
    expect(antreanDal.nomorBerikut).not.toHaveBeenCalled();
  });

  it("pasien yang sudah ke farmasi sebelum kunjungannya selesai tidak dipindahkan lagi", async () => {
    await selesai({ status: "MenungguFarmasi", farmasiAngka: 1 });
    expect(aksiDijalankan()).toEqual([]);
  });

  it("batal selesai tidak membuka antrean yang harinya sudah lewat", async () => {
    antreanDal.kunciByKunjungan.mockResolvedValue(
      antrean({ status: "Selesai", tanggal: new Date("2026-12-22T00:00:00.000Z") }),
    );
    await service.ikutiKunjungan("k-1", "reopen", ACTOR, TX);
    expect(mesin.langkah).not.toHaveBeenCalled();
  });

  it.each([
    ["sedang antre bernomor farmasi → tetap di farmasi", { status: "DilayaniFarmasi", farmasiAngka: 5 }, []],
    ["di farmasi tanpa nomor → kembali ke poli", { status: "MenungguFarmasi" }, ["bukaLagi"]],
    ["sudah selesai → kembali ke poli", { status: "Selesai", farmasiAngka: 5 }, ["bukaLagi"]],
  ] as const)("batal selesai, %s", async (_, ubah, aksi) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean(ubah));
    await service.ikutiKunjungan("k-1", "reopen", ACTOR, TX);
    expect(aksiDijalankan()).toEqual(aksi);
  });

  it.each(["Booked", "MenungguAdmisi"])("pasien berstatus %s belum bisa dipanggil ke poli", async (status) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean({ status }));
    await expect(service.ikutiKunjungan("k-1", "call", ACTOR, TX)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(aksiDijalankan()).toEqual([]);
  });

  it("kunjungan yang dibatalkan ikut membatalkan bookingnya", async () => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean({ status: "Booked" }));
    await service.ikutiKunjungan("k-1", "cancel", ACTOR, TX);
    expect(aksiDijalankan()).toEqual(["batal"]);
  });

  it("kunjungan tanpa antrean dan aksi yang tidak terkait dilewati", async () => {
    await service.ikutiKunjungan("k-1", "checkIn", ACTOR, TX);
    antreanDal.kunciByKunjungan.mockResolvedValue(null);
    await service.ikutiKunjungan("k-1", "call", ACTOR, TX);
    expect(mesin.langkah).not.toHaveBeenCalled();
  });
});

describe("ikutiResep", () => {
  const ikuti = async (ubah: Partial<AntreanEntity>, resep: string[]) => {
    antreanDal.kunciByKunjungan.mockResolvedValue(antrean(ubah));
    palsu.listStatusByKunjungan.mockResolvedValue(resep);
    await service.ikutiResep("k-1", ACTOR, TX);
  };

  beforeEach(() => {
    mesin.langkahWajib.mockImplementation(async (a: AntreanEntity) => a);
  });

  it.each([
    [["Ditelaah"], "layaniFarmasi"],
    [["Selesai"], "selesaiFarmasi"],
    [["Dibatalkan"], "tutupFarmasi"],
  ])("di farmasi, resep %j → %s", async (status, aksi) => {
    await ikuti({ status: "MenungguFarmasi" }, status);
    expect(aksiDijalankan()).toEqual([aksi]);
  });

  it.each([
    ["dari poli", "DilayaniPoli", ["Diterima"], ["keFarmasi"]],
    ["dari poli, resepnya sudah ditelaah", "DilayaniPoli", ["Ditelaah"], ["keFarmasi", "layaniFarmasi"]],
    ["sesudah selesai, ada resep tambahan", "Selesai", ["Selesai", "Diterima"], ["bukaLagi", "keFarmasi"]],
  ])("pasien bernomor kembali ke antrean farmasi %s", async (_, status, resep, aksi) => {
    await ikuti({ status, farmasiAngka: 5 }, resep);
    expect(aksiDijalankan()).toEqual(aksi);
  });

  it.each([
    ["belum mengambil nomor", { status: "DilayaniPoli" }, ["Diterima"]],
    ["tidak ada resep berjalan", { status: "DilayaniPoli", farmasiAngka: 5 }, ["Selesai"]],
    ["antreannya batal", { status: "Batal", farmasiAngka: 5 }, ["Diterima"]],
    [
      "antreannya selesai kemarin",
      { status: "Selesai", farmasiAngka: 5, tanggal: new Date("2026-12-22T00:00:00.000Z") },
      ["Diterima"],
    ],
  ])("tidak memindahkan pasien bila %s", async (_, ubah, resep) => {
    await ikuti(ubah, resep);
    expect(aksiDijalankan()).toEqual([]);
  });

  it.each([
    ["obatnya sudah disiapkan → tetap di loket", 6, "Ditelaah", []],
    ["dipanggil lebih awal lalu ditelaah → siap dipanggil lagi", 5, "Ditelaah", ["layaniFarmasi"]],
    ["dipanggil lebih awal, resepnya baru diterima → tetap di loket", 5, "Diterima", []],
    ["obatnya sudah diserahkan, sisanya belum ditelaah → menunggu telaah", 6, "Diterima", ["tungguTelaah"]],
  ])("pasien sedang dipanggil, %s", async (_, taskid, resep, aksi) => {
    await ikuti({ status: "DipanggilFarmasi", tasks: [{ taskid }] as AntreanEntity["tasks"] }, ["Selesai", resep]);
    expect(aksiDijalankan()).toEqual(aksi);
  });

  it.each([
    ["obatnya masih ada di depo loket itu → tetap di loket", ["RJ"], []],
    ["sisa obatnya di depo lain → siap dipanggil depo itu", ["PUSAT"], ["layaniFarmasi"]],
  ])("pasien sedang dipanggil loket berdepo, %s", async (_, depo, aksi) => {
    palsu.listKodeDepoPos.mockResolvedValue(["RJ"]);
    palsu.listBerjalan.mockResolvedValue(depo.map((depoKode) => ({ status: "Ditelaah", depoKode, depoNama: depoKode })));
    const riwayat = [{ loket: { id: "l-1", nama: "Loket 1", posId: "pos-1" } }];
    const tasks = [{ taskid: 6 }] as AntreanEntity["tasks"];
    await ikuti({ status: "DipanggilFarmasi", tasks, riwayat }, ["Selesai", "Ditelaah"]);
    expect(palsu.listKodeDepoPos).toHaveBeenCalledWith("pos-1", TX);
    expect(aksiDijalankan()).toEqual(aksi);
  });

  it("resep yang tersisa belum ditelaah → pasien menunggu telaah lagi, tidak bisa dipanggil", async () => {
    await ikuti({ status: "DilayaniFarmasi" }, ["Selesai", "Diterima"]);
    expect(aksiDijalankan()).toEqual(["tungguTelaah"]);
  });
});
