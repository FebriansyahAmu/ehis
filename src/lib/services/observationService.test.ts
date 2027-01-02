import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { pantauKosong, type IsiPantau } from "@/lib/intensif/pantau/isi";
import type { ObservationInput } from "@/lib/schemas/observation";

const palsu = vi.hoisted(() => ({ kunjungan: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (jalankan: (tx: object) => unknown) => jalankan({}) }));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: palsu.kunjungan }));
vi.mock("@/lib/dal/observationDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/dal/ventilasi/ventilasiDal", () => ({}));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async ({ userId }: Actor) => `Nama ${userId}` }));
vi.mock("@/lib/services/shift/shiftService", () => ({ muatAturanShift: async () => ({}), dinasSaat: () => ({ shift: "Pagi" }) }));

import { makeObservationService } from "./observationService";

const KINI = new Date("2027-01-01T05:00:00.000Z");
const K = "11111111-1111-4111-8111-111111111111";
const akun = (userId: string) => ({ userId, pegawaiId: `p-${userId}` }) as unknown as Actor;
const PERAWAT = akun("rina");
const LAIN = akun("budi");

const ISI: ObservationInput = {
  tdSistolik: 120, tdDiastolik: 80, nadi: 80, respirasi: 16, suhu: 36.6, spo2: 98, gcsEye: 4, gcsVerbal: 5, gcsMotor: 6, skalaNyeri: 0,
  statusKesadaran: "Compos_Mentis", tidakDinilai: {}, pantau: null,
};
const PANTAU: IsiPantau = { ...pantauKosong(), irama: "Sinus", fio2: 40, rass: -1, pupilKanan: { ukuran: 3, reaksi: "Cepat" } };

interface Baris {
  id: string; kunjunganId: string; waktuObservasi: Date; createdAt: Date; authorUserId: string; perawat: string;
  ditarikAt: Date | null; mengoreksiId: string | null; pengganti: { id: string } | null; beratBadan?: number | null;
  pantau: object | null;
}

const KOLOM_KOSONG = {
  pupilKanan: null, reaksiKanan: null, pupilKiri: null, reaksiKiri: null,
  cpotWajah: null, cpotGerakan: null, cpotOtot: null, cpotVentilasi: null, camBerubah: null, camPerhatian: null, camPikiran: null,
  ventMode: null, ventTidal: null, ventLaju: null, ventTekanan: null, ventPeep: null, ventPuncak: null, ventPlato: null,
  ventFrekuensi: null, ventAmplitudo: null, ventRerata: null,
};
const VENTILATOR = {
  mode: "AC_Volume", ventTidal: 420, ventLaju: 16, ventTekanan: null, ventPeep: 8, ventPuncak: null, ventPlato: null, ventFrekuensi: null, ventAmplitudo: null, ventRerata: null,
} as const;
const terisi = (kolom: object) => Object.fromEntries(Object.entries(kolom).filter(([, nilai]) => nilai !== undefined));
const LAHIR = new Date("1970-05-01T00:00:00.000Z");

function gudang(pindah: object[] = [], ventilasi: object[] = []) {
  const listVentilasi = vi.fn(async () => ventilasi as never);
  const baris: Baris[] = [];
  const berlaku = () => baris.filter((b) => !b.ditarikAt).sort((a, b) => b.waktuObservasi.getTime() - a.waktuObservasi.getTime());
  const create = vi.fn(async ({ id, pantau, ...data }: Omit<Partial<Baris>, "pantau"> & { pantau?: { create: object } }) => {
    const baru = {
      ditarikAt: null, mengoreksiId: null, pengganti: null, beratBadan: null, tinggiBadan: null, createdAt: KINI, ...data,
      id: id ?? `b${baris.length + 1}`, pantau: pantau ? { ...KOLOM_KOSONG, ...terisi(pantau.create) } : null,
    } as Baris;
    const lama = baris.find((b) => b.id === baru.mengoreksiId);
    if (lama) lama.pengganti = { id: baru.id };
    baris.push(baru);
    return baru;
  });
  const dal = {
    create,
    findKiriman: async (id: string, kunjunganId: string) => baris.find((b) => b.id === id && b.kunjunganId === kunjunganId) ?? null,
    tarik: async (id: string, kunjunganId: string, data: Partial<Baris>) => {
      const ada = baris.find((b) => b.id === id && b.kunjunganId === kunjunganId && !b.ditarikAt);
      if (ada) Object.assign(ada, data);
      return !!ada;
    },
    halaman: async (_: string, { limit }: { limit: number }) => [...baris].reverse().slice(0, limit),
    pengukuranTerbaru: async () => berlaku(),
    pertama: async () => berlaku().at(-1) ?? null,
    terakhir: async () => berlaku()[0] ?? null,
    jumlah: async () => berlaku().length,
  };
  const rawat = { listPindah: async () => pindah as never, listAsalIgd: async () => [{ ranapId: K, igd: { id: "igd" } }] as never };
  return { baris, create, listVentilasi, layanan: makeObservationService({ clock: { now: () => KINI }, dal: dal as never, rawat, ventilasi: { list: listVentilasi } as never }) };
}

const galat = (janji: Promise<unknown>) => janji.then(() => null, (e: { code: string; message: string; details?: unknown }) => e);

beforeEach(() => palsu.kunjungan.mockResolvedValue({ id: K, areaRawat: "RawatInap", pasien: { tanggalLahir: LAHIR } }));
const diIntensif = (tanggalLahir = LAHIR) => palsu.kunjungan.mockResolvedValue({ id: K, areaRawat: "Intensif", pasien: { tanggalLahir } });

describe("mencatat tanda vital", () => {
  it("petugas, shift, dan jam ditentukan server", async () => {
    const { layanan } = gudang();
    expect(await layanan.record(K, ISI, PERAWAT)).toMatchObject({
      perawat: "Nama rina", shift: "Pagi", waktuObservasi: KINI.toISOString(), vitalSigns: { nadi: 80 }, ditarik: null, mengoreksiId: null,
    });
  });

  it("kiriman yang diulang tidak membuat catatan kedua", async () => {
    const { layanan, create } = gudang();
    const sekali = await layanan.record(K, ISI, PERAWAT, "kirim-1");
    expect(await layanan.record(K, ISI, PERAWAT, "kirim-1")).toEqual(sekali);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("batas nilai mengikuti umur pasien", async () => {
    const { layanan, create } = gudang();
    const cepat = { ...ISI, respirasi: 90 };
    expect(await galat(layanan.record(K, cepat, PERAWAT))).toMatchObject({ code: "VALIDATION" });
    expect(create).not.toHaveBeenCalled();
    palsu.kunjungan.mockResolvedValue({ id: K, pasien: { tanggalLahir: new Date("2026-12-28T00:00:00.000Z") } });
    expect((await layanan.record(K, cepat, PERAWAT)).vitalSigns.respirasi).toBe(90);
  });

  it("menolak jam yang belum lewat", async () => {
    const { layanan } = gudang();
    expect(await galat(layanan.record(K, { ...ISI, waktuObservasi: "2027-01-01T05:06:00.000Z" }, PERAWAT))).not.toBeNull();
    expect(await galat(layanan.record(K, { ...ISI, waktuObservasi: "2027-01-01T05:04:00.000Z" }, PERAWAT))).toBeNull();
  });
});

describe("isian lembar pantau", () => {
  const berpantau = { ...ISI, pantau: PANTAU };

  it("tersimpan bersama tanda vital, hanya untuk pasien di ruangan intensif", async () => {
    const { layanan } = gudang();
    expect(await galat(layanan.record(K, berpantau, PERAWAT))).toMatchObject({ code: "VALIDATION" });
    diIntensif();
    expect(await layanan.record(K, berpantau, PERAWAT)).toMatchObject({ vitalSigns: { nadi: 80 }, pantau: PANTAU });
  });

  it("yang terlambat dicatat tetap diterima selama jamnya saat pasien masih di ruang intensif", async () => {
    const { layanan } = gudang([{ dariKelas: "ICU", keKelas: "Kelas_1", selesaiAt: new Date("2027-01-01T04:30:00.000Z") }]);
    const pada = (waktuObservasi: string) => layanan.record(K, { ...berpantau, waktuObservasi }, PERAWAT);
    expect(await pada("2027-01-01T04:00:00.000Z")).toMatchObject({ pantau: PANTAU });
    expect(await galat(pada("2027-01-01T04:45:00.000Z"))).toMatchObject({ code: "VALIDATION" });
  });

  it("skala dewasa ditolak untuk anak", async () => {
    const { layanan } = gudang();
    diIntensif(new Date("2020-05-01T00:00:00.000Z"));
    expect(await galat(layanan.record(K, berpantau, PERAWAT))).toMatchObject({ code: "VALIDATION" });
    expect(await galat(layanan.record(K, { ...ISI, pantau: { ...PANTAU, rass: null } }, PERAWAT))).toBeNull();
  });

  it("setelan ventilator hanya diterima pada jam ventilatornya berjalan, termasuk yang dimulai di IGD", async () => {
    diIntensif();
    const ventilator = VENTILATOR;
    const { layanan, listVentilasi } = gudang([], [{ mulaiAt: new Date("2027-01-01T02:00:00.000Z"), selesaiAt: new Date("2027-01-01T04:00:00.000Z") }]);
    const pada = (waktuObservasi: string, isi: Partial<IsiPantau>) => layanan.record(K, { ...ISI, pantau: { ...PANTAU, ...isi }, waktuObservasi }, PERAWAT);
    expect(await pada("2027-01-01T03:00:00.000Z", { ventilator })).toMatchObject({ pantau: { ventilator } });
    expect(listVentilasi).toHaveBeenCalledWith(["igd", K]);
    expect(await galat(pada("2027-01-01T04:30:00.000Z", { ventilator }))).toMatchObject({ code: "VALIDATION", details: { fields: { ventMode: expect.stringContaining("tidak berjalan") } } });
    expect(await pada("2027-01-01T04:30:00.000Z", {})).toMatchObject({ pantau: { ventilator: null } });
  });

  it("koreksi nilai lain tidak tertahan oleh setelan yang episodenya diubah belakangan", async () => {
    diIntensif();
    const ventilator = VENTILATOR;
    const waktuObservasi = "2027-01-01T03:00:00.000Z";
    const isi = (nadi: number, ventPeep = 8) => ({ ...ISI, nadi, waktuObservasi, pantau: { ...PANTAU, ventilator: { ...ventilator, ventPeep } } });
    const { layanan, listVentilasi } = gudang([], [{ mulaiAt: new Date("2027-01-01T02:00:00.000Z"), selesaiAt: null }]);
    const lama = await layanan.record(K, isi(180), PERAWAT);
    listVentilasi.mockResolvedValueOnce([] as never).mockResolvedValueOnce([] as never);
    expect(await galat(layanan.koreksi(K, lama.id, { alasan: "Salah ketik", pengganti: isi(80, 5) }, LAIN))).toMatchObject({ code: "VALIDATION" });
    expect(await layanan.koreksi(K, lama.id, { alasan: "Salah ketik", pengganti: isi(80) }, LAIN)).toMatchObject({ vitalSigns: { nadi: 80 }, pantau: { ventilator } });
  });

  it("bisa dikoreksi dari bangsal, dan isiannya tidak boleh hilang", async () => {
    const { layanan } = gudang();
    diIntensif();
    const lama = await layanan.record(K, berpantau, PERAWAT);
    palsu.kunjungan.mockResolvedValue({ id: K, areaRawat: "RawatInap", pasien: { tanggalLahir: LAHIR } });
    expect(await galat(layanan.koreksi(K, lama.id, { alasan: "Salah ketik", pengganti: ISI }, LAIN))).toMatchObject({ code: "VALIDATION" });
    const baru = await layanan.koreksi(K, lama.id, { alasan: "Salah ketik", pengganti: { ...ISI, pantau: { ...PANTAU, fio2: 50 } } }, LAIN);
    expect(baru).toMatchObject({ mengoreksiId: lama.id, pantau: { fio2: 50, rass: -1 } });
  });
});

describe("mengoreksi tanda vital", () => {
  it("petugas lain boleh mengoreksi, catatan lama tetap ada", async () => {
    const { layanan, baris } = gudang();
    const lama = await layanan.record(K, { ...ISI, nadi: 180 }, PERAWAT);
    const baru = await layanan.koreksi(K, lama.id, { alasan: "Salah ketik", pengganti: ISI }, LAIN);
    expect(baru).toMatchObject({ mengoreksiId: lama.id, vitalSigns: { nadi: 80 }, perawat: "Nama budi" });
    expect(baris[0]).toMatchObject({ nadi: 180, alasanTarik: "Salah ketik", ditarikOleh: "Nama budi", ditarikUserId: "budi" });
    const { items } = await layanan.daftar(K, { limit: 10 });
    expect(items.map((i) => i.ditarik?.diganti ?? null)).toEqual([null, true]);
  });

  it("catatan yang sudah dikoreksi tidak bisa dikoreksi lagi", async () => {
    const { layanan, baris } = gudang();
    const lama = await layanan.record(K, ISI, PERAWAT);
    await layanan.koreksi(K, lama.id, { alasan: "Salah ketik", pengganti: ISI }, LAIN);
    expect(await galat(layanan.koreksi(K, lama.id, { alasan: "Lagi", pengganti: ISI }, PERAWAT))).toMatchObject({ code: "CONFLICT" });
    expect(baris).toHaveLength(2);
  });

  it("koreksi yang dikirim ulang mengembalikan hasil yang sama", async () => {
    const { layanan, baris } = gudang();
    const lama = await layanan.record(K, ISI, PERAWAT);
    const isi = { alasan: "Salah ketik", pengganti: ISI };
    const sekali = await layanan.koreksi(K, lama.id, isi, LAIN, "kirim-2");
    expect(await layanan.koreksi(K, lama.id, isi, LAIN, "kirim-2")).toEqual(sekali);
    expect(baris).toHaveLength(2);
  });

  it("nilai pengganti yang tidak sah tidak menarik catatan lama", async () => {
    const { layanan, baris } = gudang();
    const lama = await layanan.record(K, ISI, PERAWAT);
    expect(await galat(layanan.koreksi(K, lama.id, { alasan: "Salah", pengganti: { ...ISI, respirasi: 90 } }, LAIN))).not.toBeNull();
    expect(baris[0].ditarikAt).toBeNull();
  });

  it("pembatalan yang diulang orang yang sama diterima, oleh orang lain ditolak", async () => {
    const { layanan } = gudang();
    const lama = await layanan.record(K, ISI, PERAWAT);
    const batal = { alasan: "Salah pasien", pengganti: null };
    expect((await layanan.koreksi(K, lama.id, batal, LAIN)).ditarik).toMatchObject({ alasan: "Salah pasien", diganti: false });
    expect((await layanan.koreksi(K, lama.id, batal, LAIN)).ditarik).toMatchObject({ oleh: "Nama budi" });
    expect(await galat(layanan.koreksi(K, lama.id, batal, PERAWAT))).toMatchObject({ code: "CONFLICT" });
  });

  it("catatan kunjungan lain tidak ditemukan", async () => {
    const { layanan } = gudang();
    const lama = await layanan.record(K, ISI, PERAWAT);
    expect(await galat(layanan.koreksi("22222222-2222-4222-8222-222222222222", lama.id, { alasan: "x", pengganti: null }, LAIN))).toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("ringkasan tanda vital", () => {
  it("catatan yang dibatalkan tidak dipakai, berat badan lama tetap terbaca", async () => {
    const { layanan } = gudang();
    await layanan.record(K, { ...ISI, beratBadan: 61.5, waktuObservasi: "2027-01-01T01:00:00.000Z" }, PERAWAT);
    const salah = await layanan.record(K, { ...ISI, nadi: 180, waktuObservasi: "2027-01-01T04:00:00.000Z" }, PERAWAT);
    expect((await layanan.ringkas(K)).terkini?.vitalSigns).toMatchObject({ nadi: 180, beratBadan: 61.5 });
    await layanan.koreksi(K, salah.id, { alasan: "Salah pasien", pengganti: null }, PERAWAT);
    expect(await layanan.ringkas(K)).toMatchObject({
      acuan: { kelompok: "dewasa", umurTahun: 56 }, jumlah: 1,
      terkini: { vitalSigns: { nadi: 80, beratBadan: 61.5 }, waktu: { beratBadan: "2027-01-01T01:00:00.000Z" } },
    });
  });

  it("belum pernah diukur", async () => {
    expect(await gudang().layanan.ringkas(K)).toMatchObject({ terkini: null, pertama: null, terakhir: null, jumlah: 0 });
  });

  it("daftar memberi tanda lanjut bila masih ada", async () => {
    const { layanan } = gudang();
    for (let i = 0; i < 3; i++) await layanan.record(K, ISI, PERAWAT);
    const { items, cursor } = await layanan.daftar(K, { limit: 2 });
    expect([items.length, cursor]).toEqual([2, items[1].id]);
  });
});
