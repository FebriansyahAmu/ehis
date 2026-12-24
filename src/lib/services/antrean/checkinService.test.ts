import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({
  findPasienById: vi.fn(),
  cariLoket: vi.fn(),
  kunciPasien: vi.fn(),
  findActiveByPatient: vi.fn(),
  catatHadir: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/antrean/antreanDal", () => ({ kunciPasien: palsu.kunciPasien }));
vi.mock("@/lib/dal/kunjunganDal", () => ({
  findActiveByPatient: palsu.findActiveByPatient,
  catatHadir: palsu.catatHadir,
}));
vi.mock("@/lib/dal/antrean/identitasDal", () => ({ findPasienById: palsu.findPasienById }));
vi.mock("@/lib/services/kunjunganService", () => ({ kunjunganService: {} }));
vi.mock("./loketTujuan", () => ({ cariLoket: palsu.cariLoket }));
vi.mock("./mesinAntrean", () => ({ mesinAntrean: {} }));
vi.mock("./pelaku", () => ({ pelakuDari: async () => ({ nama: "Anjungan 1", userId: "u-1" }) }));

import type { Actor } from "@/lib/auth/actor";
import { fixedClock } from "@/lib/core/clock";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import { makeCheckinService } from "./checkinService";
import type { MesinAntrean } from "./mesinAntrean";

const KINI = new Date("2026-12-23T02:00:00.000Z");
const ACTOR = { userId: "u-1" } as Actor;
const SEP = { status: "Terbit", noSep: "SEP-1", deletedAt: null };

const booking = (ubah: object = {}) =>
  ({
    id: "a-1",
    tanggal: new Date("2026-12-23T00:00:00.000Z"),
    status: "Booked",
    caraBayar: "BPJS",
    jenisPasien: "Lama",
    prioritas: false,
    poliId: "poli-1",
    pasien: { id: "p-1" },
    kunjungan: { id: "k-1", sep: null },
    ...ubah,
  }) as AntreanEntity;

const mesin = { langkahWajib: vi.fn() };
const daftarkan = vi.fn();
const { checkin } = makeCheckinService({
  clock: fixedClock(KINI),
  mesin: mesin as unknown as MesinAntrean,
  daftarkan,
});
const langkah = () => mesin.langkahWajib.mock.calls.map((c) => [c[1], c[4].loketId]);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.cariLoket.mockResolvedValue({ id: "l-1", huruf: "A" });
  mesin.langkahWajib.mockImplementation(async (a: object) => a);
});

describe("check-in kunjungan yang sudah didaftarkan", () => {
  it.each([
    ["pasien umum", { caraBayar: "Umum" }],
    ["pasien BPJS yang SEP-nya sudah terbit", { kunjungan: { id: "k-1", sep: SEP } }],
  ])("%s langsung ke poli tanpa mendaftar ulang", async (_, ubah) => {
    await checkin(booking(ubah), ACTOR);
    expect(langkah()).toEqual([["daftarPoli", undefined]]);
    expect(daftarkan).not.toHaveBeenCalled();
  });

  it.each([
    ["belum punya SEP", null],
    ["SEP-nya gagal terbit", { ...SEP, status: "Gagal", noSep: null }],
    ["SEP-nya sudah diganti", { ...SEP, deletedAt: KINI }],
  ])("pasien BPJS yang %s ke loket admisi", async (_, sep) => {
    await checkin(booking({ kunjungan: { id: "k-1", sep } }), ACTOR);
    expect(langkah()).toEqual([["hadirAdmisi", "l-1"]]);
  });

  it("waktu kunjungan menjadi waktu pasien datang", async () => {
    await checkin(booking(), ACTOR);
    expect(palsu.catatHadir).toHaveBeenCalledExactlyOnceWith("k-1", KINI, expect.anything());
  });

  it("ditolak selama pasien punya kunjungan lain yang belum selesai", async () => {
    palsu.findActiveByPatient.mockResolvedValue({ id: "k-9" });
    await expect(checkin(booking(), ACTOR)).rejects.toMatchObject({ code: "FORBIDDEN_STATE" });
    expect(palsu.catatHadir).not.toHaveBeenCalled();
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });

  it("di loket petugas, nomornya tetap di loket itu", async () => {
    await checkin(booking(), ACTOR, { loketId: "l-9" });
    expect(langkah()).toEqual([["hadirAdmisi", "l-9"]]);
    expect(palsu.cariLoket).not.toHaveBeenCalled();
  });

  it("ditolak di luar hari pemeriksaan", async () => {
    await expect(checkin(booking({ tanggal: new Date("2026-12-30T00:00:00.000Z") }), ACTOR)).rejects.toMatchObject({
      code: "FORBIDDEN_STATE",
    });
    expect(mesin.langkahWajib).not.toHaveBeenCalled();
  });
});
