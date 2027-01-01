import { describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { CatatCairanInput } from "@/lib/schemas/intakeOutput/intakeOutput";

vi.mock("@/lib/dal/intakeOutput/intakeOutputDal", () => ({}));
vi.mock("@/lib/dal/intensif/penilaianIntensifDal", () => ({}));
vi.mock("@/lib/dal/intensif/rawatDal", () => ({}));
vi.mock("@/lib/dal/observationDal", () => ({}));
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

function gudang({ dokter = null as { pegawaiId: string; nama: string } | null, lama = [] as Partial<Baris>[] } = {}) {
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
    dal: dal as never, kunjunganDal: { kunjungan: async () => RANAP } as never, rawat: { listAsalIgd: async () => [{ ranapId: "ri", igd: IGD }] as never },
    observasi: { suhuDanBerat: async () => [] } as never, dokterSendiri: async () => dokter, clock: { now: () => KINI },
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
