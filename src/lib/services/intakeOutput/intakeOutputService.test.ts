import { describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { AsalInput, CairanBerjalanDTO, CatatCairanInput } from "@/lib/schemas/intakeOutput/intakeOutput";

vi.mock("@/lib/dal/intakeOutput/intakeOutputDal", () => ({}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/dal/intensif/terapiMasukDal", () => ({}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ kunci: async () => {} }));
vi.mock("@/lib/dal/mar/marDal", () => ({}));
vi.mock("@/lib/dal/observationDal", () => ({}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (jalankan: (tx: object) => unknown) => jalankan({}) }));
vi.mock("@/lib/services/intensif/dokterPemutus", () => ({ makeDokterPemutus: () => ({ sendiri: async () => null }) }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async ({ userId }: Actor) => `Nama ${userId}` }));
vi.mock("@/lib/services/shift/shiftService", async () => {
  const { ATURAN_BAWAAN, dinasPada } = await import("@/lib/shift/jamShift");
  const { rsJamDinding } = await import("@/lib/time/rsTime");
  return { muatAturanShift: async () => ATURAN_BAWAAN, dinasSaat: (aturan: typeof ATURAN_BAWAAN, waktu: Date) => dinasPada(aturan, rsJamDinding(waktu)) };
});

import { parseClientDateTime } from "@/lib/time/rsTime";
import { makeIntakeOutputService } from "./intakeOutputService";

const jam = (teks: string) => parseClientDateTime(teks)!;
const KINI = jam("2027-01-02T12:00");
const akun = (userId: string) => ({ userId, pegawaiId: `p-${userId}` }) as unknown as Actor;
const PERAWAT = akun("rina");
const LAIN = akun("budi");

const IGD = {
  id: "igd", dilayaniAt: jam("2027-01-01T20:00"), waktuKunjungan: jam("2027-01-01T19:45"), mutasi: [], ventilasi: [], akhirRawat: jam("2027-01-02T01:00"),
};
const RANAP = { id: "ri", dilayaniAt: jam("2027-01-02T01:10"), waktuKunjungan: jam("2027-01-02T01:00"), selesaiAt: null, mutasi: [], kelas: "ICU" };

const ISI: CatatCairanInput = { waktu: "2027-01-02T10:00", catatan: "", isi: [{ tipe: "intake", kategori: "IV", volume: 500 }, { tipe: "output", kategori: "Urine", volume: 0 }] };

interface Baris { id: string; kirimanId?: string; kunjunganId: string; authorUserId: string | null; waktu: Date; deletedAt: Date | null; deletedUserId: string | null; deletedOleh: string | null; alasanHapus: string | null }

const BERJALAN: CairanBerjalanDTO = {
  terapi: [{ id: "t-1", jenis: "Cairan", nama: "Ringer Laktat", catatan: [{ jenis: "Mulai", pada: jam("2027-01-02T06:00").getTime(), nilai: 83 }], hingga: jam("2027-01-02T08:00").toISOString(), manualPada: null }],
  obat: [{ id: "m-1", nama: "Meropenem", pada: jam("2027-01-02T09:30").toISOString() }],
};

function gudang({ dokter = null as { pegawaiId: string; nama: string } | null, lama = [] as Partial<Baris>[], berjalan = BERJALAN } = {}) {
  const KOSONG = { deletedAt: null, deletedUserId: null, deletedOleh: null, alasanHapus: null };
  const baris = lama.map((b) => ({ ...KOSONG, waktu: KINI, ...b })) as Baris[];
  const createEntries = vi.fn(async (data: Partial<Baris>[]) => {
    const baru = data.map((d, i) => ({ ...KOSONG, ...d, id: d.id ?? `b${baris.length + i}` }) as Baris);
    baris.push(...baru);
    return baru;
  });
  const dal = {
    createEntries,
    listEntries: async (ids: string[]) => baris.filter((b) => ids.includes(b.kunjunganId)),
    latestTarget: async () => null,
    listIwl: async () => [],
    findEntry: async (id: string, kunjunganId: string) => baris.find((b) => b.id === id && b.kunjunganId === kunjunganId) ?? null,
    entriKiriman: async (kirimanId: string, kunjunganId: string) => baris.filter((b) => b.kirimanId === kirimanId && b.kunjunganId === kunjunganId),
    batalkanEntry: async (id: string, _: string, cap: Partial<Baris>) => {
      const ada = baris.find((b) => b.id === id && !b.deletedAt);
      if (ada) Object.assign(ada, cap);
      return !!ada;
    },
    targetKiriman: async () => null,
    createTarget: async (data: object) => ({ ...data, createdAt: KINI }),
  };
  const layanan = makeIntakeOutputService({
    dal: dal as never, kunjungan: { kunjungan: async () => RANAP } as never, rawat: { listAsalIgd: async () => [{ ranapId: "ri", igd: IGD }] as never },
    observasi: { suhuDanBerat: async () => [] } as never, dokterSendiri: async () => dokter, muatBerjalan: async () => berjalan, clock: { now: () => KINI },
  });
  return { baris, createEntries, layanan };
}

const galat = (janji: Promise<unknown>) => janji.then(() => null, (e: { code: string; details?: unknown }) => e);

describe("mencatat cairan", () => {
  it("beberapa cairan tersimpan sekali, penulis dan shiftnya dari server", async () => {
    const { layanan, baris } = gudang();
    expect(await layanan.catat("ri", ISI, PERAWAT, "kirim-1")).toMatchObject([
      { id: "kirim-1", kategori: "IV", volume: 500, shift: "Pagi", waktu: "10:00", pencatat: "Nama rina", batal: null, lain: false },
      { kategori: "Urine", volume: 0 },
    ]);
    expect(baris.map(({ kirimanId }) => kirimanId)).toEqual(["kirim-1", "kirim-1"]);
  });

  it("kiriman yang diulang mengembalikan semua barisnya tanpa menambah", async () => {
    const { layanan, createEntries } = gudang();
    const sekali = await layanan.catat("ri", ISI, PERAWAT, "kirim-1");
    expect(await layanan.catat("ri", ISI, PERAWAT, "kirim-1")).toEqual(sekali);
    expect(createEntries).toHaveBeenCalledTimes(1);
  });

  it("jamnya sejak pasien dirawat di IGD sampai sekarang", async () => {
    const { layanan } = gudang();
    expect(await layanan.catat("ri", { ...ISI, waktu: "2027-01-01T21:00" }, PERAWAT)).toHaveLength(2);
    expect(await galat(layanan.catat("ri", { ...ISI, waktu: "2027-01-01T15:00" }, PERAWAT))).toMatchObject({ details: { fields: { waktu: expect.any(String) } } });
    expect(await galat(layanan.catat("ri", { ...ISI, waktu: "2027-01-02T15:00" }, PERAWAT))).toMatchObject({ details: { fields: { waktu: expect.any(String) } } });
  });
});

describe("mencatat infus dan obat yang berjalan", () => {
  const TERAPI: AsalInput = { jenis: "Terapi", id: "t-1", hingga: jam("2027-01-02T08:00").toISOString() };
  const OBAT: AsalInput = { jenis: "MAR", id: "m-1" };
  const dari = (asal: AsalInput, lain: Partial<CatatCairanInput> = {}): CatatCairanInput => ({
    waktu: "2027-01-02T10:00", catatan: "", isi: [{ tipe: "intake", kategori: "IV", subKategori: "ketikan layar", volume: 166, asal }], ...lain,
  });

  it("namanya dari server dan tersambung ke sumbernya", async () => {
    const { layanan, createEntries } = gudang();
    await layanan.catat("ri", { ...dari(TERAPI), isi: [...dari(TERAPI).isi, ...dari(OBAT).isi] }, PERAWAT, "kirim-1");
    expect(createEntries.mock.calls[0][0]).toMatchObject([
      { id: "kirim-1", subKategori: "Ringer Laktat", terapiId: "t-1" }, { subKategori: "Meropenem", marEntryId: "m-1" },
    ]);
  });

  it("ditolak bila perawat lain baru saja mencatatnya", async () => {
    const { layanan, createEntries } = gudang();
    expect(await galat(layanan.catat("ri", dari({ ...TERAPI, hingga: null }), PERAWAT))).toMatchObject({ details: { fields: { "asal-t-1": expect.stringContaining("Baru saja dicatat sampai pukul 08") } } });
    expect(createEntries).not.toHaveBeenCalled();
  });

  it("ditolak bila tidak ada di daftar, belum dimulai, atau terisi dua kali", async () => {
    const { layanan } = gudang();
    expect(await galat(layanan.catat("ri", dari({ jenis: "MAR", id: "m-9" }), PERAWAT))).toMatchObject({ details: { fields: { "asal-m-9": expect.any(String) } } });
    expect(await galat(layanan.catat("ri", dari(OBAT, { waktu: "2027-01-02T09:00" }), PERAWAT))).toMatchObject({ details: { fields: { "asal-m-1": expect.stringContaining("09") } } });
    expect(await galat(layanan.catat("ri", dari(TERAPI, { waktu: "2027-01-02T05:00" }), PERAWAT))).toMatchObject({ details: { fields: { "asal-t-1": expect.stringContaining("baru dimulai") } } });
    expect(await galat(layanan.catat("ri", { ...dari(OBAT), isi: [...dari(OBAT).isi, ...dari(OBAT).isi] }, PERAWAT))).toMatchObject({ details: { fields: { "asal-m-1": expect.stringContaining("dua kali") } } });
  });
});

describe("membaca cairan", () => {
  it("catatan dari IGD ikut, dan yang dibatalkan tetap terbaca", async () => {
    const batal = { deletedAt: KINI, deletedOleh: "Ns. Budi", alasanHapus: "Salah pasien" };
    const { layanan } = gudang({ lama: [{ id: "a", kunjunganId: "igd" }, { id: "b", kunjunganId: "ri", ...batal }] });
    const { entries, masa, bolehTarget } = await layanan.get("ri", PERAWAT);
    expect(entries).toMatchObject([{ id: "a", lain: true, batal: null }, { id: "b", lain: false, batal: { oleh: "Ns. Budi", alasan: "Salah pasien" } }]);
    expect(masa).toEqual({ mulai: "2027-01-01T20:00", akhir: null });
    expect(bolehTarget).toBe(false);
  });
});

describe("membatalkan catatan cairan", () => {
  const TERCATAT = { lama: [{ id: "a", kunjunganId: "ri" }, { id: "dari-igd", kunjunganId: "igd" }] };
  const ALASAN = { alasan: "Salah volume" };

  it("nama, jam, dan alasannya tersimpan, dan kiriman ulang diterima", async () => {
    const { layanan } = gudang(TERCATAT);
    const sekali = await layanan.batalkan("ri", "a", ALASAN, LAIN);
    expect(sekali.batal).toEqual({ pada: KINI.toISOString(), oleh: "Nama budi", alasan: "Salah volume" });
    expect(await layanan.batalkan("ri", "a", ALASAN, LAIN)).toEqual(sekali);
    expect(await galat(layanan.batalkan("ri", "a", ALASAN, PERAWAT))).toMatchObject({ code: "CONFLICT" });
  });

  it("catatan kunjungan lain tidak bisa dibatalkan dari sini", async () => {
    expect(await galat(gudang(TERCATAT).layanan.batalkan("ri", "dari-igd", ALASAN, LAIN))).toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("target cairan", () => {
  const TARGET = { restriksiIntake: 1500, targetBalance: -500, catatan: "" };

  it("hanya dari akun dokter, dan namanya nama dokter itu", async () => {
    expect(await galat(gudang().layanan.setTarget("ri", TARGET, PERAWAT))).toMatchObject({ code: "FORBIDDEN" });
    const { layanan } = gudang({ dokter: { pegawaiId: "d", nama: "dr. Budi" } });
    expect(await layanan.setTarget("ri", TARGET, LAIN)).toMatchObject({ updatedBy: "dr. Budi", restriksiIntake: 1500 });
  });
});
