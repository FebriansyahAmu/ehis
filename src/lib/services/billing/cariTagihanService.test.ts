import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StatusBayar } from "@/lib/billing/hitungTagihan";
import { MAKS_RINGKASAN } from "@/lib/billing/saringanTagihan";
import { CariTagihanQuery, RingkasanTagihanQuery } from "@/lib/schemas/billing/cariTagihan";
import { cariIdKunjungan } from "@/lib/dal/billing/cariTagihanDal";
import { billingProjectionService } from "./billingProjectionService";
import { cariTagihanService } from "./cariTagihanService";

vi.mock("@/lib/dal/billing/cariTagihanDal", () => ({ cariIdKunjungan: vi.fn() }));
vi.mock("./billingProjectionService", () => ({ billingProjectionService: { listByKunjunganIds: vi.fn() } }));

const id = (ke: number) => `k${String(ke).padStart(5, "0")}`;
const nomor = (kunjungan: string) => Number(kunjungan.slice(1));

function siapkan(banyak: number, status: (ke: number) => StatusBayar) {
  vi.mocked(cariIdKunjungan).mockImplementation(async (_, batas, sesudah) => {
    const mulai = sesudah ? nomor(sesudah) + 1 : 1;
    return Array.from({ length: Math.max(0, Math.min(batas, banyak - mulai + 1)) }, (_kosong, i) => id(mulai + i));
  });
  vi.mocked(billingProjectionService.listByKunjunganIds).mockImplementation(async (ids) =>
    ids.toReversed().map((kunjunganId) => {
      const ke = nomor(kunjunganId);
      const billingStatus = status(ke);
      return {
        kunjunganId,
        total: ke,
        sisa: billingStatus === "Lunas" ? 0 : ke,
        dibayar: 0,
        billingStatus,
      } as never;
    }),
  );
}

const cari = (query: object = {}) => cariTagihanService.cari(CariTagihanQuery.parse(query));

beforeEach(() => vi.clearAllMocks());

describe("cari", () => {
  it("mengikuti urutan pencarian dan memberi penanda halaman berikutnya", async () => {
    siapkan(5, () => "Belum Lunas");
    const halaman = await cari({ limit: 2 });
    expect(halaman.items.map((b) => b.kunjunganId)).toEqual([id(1), id(2)]);
    expect(halaman.cursor).toBe(id(2));
    expect(cariIdKunjungan).toHaveBeenCalledExactlyOnceWith(expect.anything(), 3, undefined);
  });

  it("tidak memberi penanda saat semua sudah tampil", async () => {
    siapkan(2, () => "Lunas");
    expect((await cari({ limit: 2 })).cursor).toBeNull();
  });

  it("menemukan tagihan lama yang tertutup ratusan tagihan lunas", async () => {
    siapkan(260, (ke) => (ke > 250 ? "Belum Lunas" : "Lunas"));
    const halaman = await cari({ status: "belum-lunas", limit: 5 });
    expect(halaman.items.map((b) => b.kunjunganId)).toEqual([251, 252, 253, 254, 255].map(id));
    expect(halaman.cursor).toBe(id(255));
  });

  it("berhenti sesudah seribu kunjungan dan bisa dilanjutkan dari sana", async () => {
    siapkan(1_500, () => "Lunas");
    expect(await cari({ status: "belum-lunas" })).toEqual({ items: [], cursor: id(1_000) });
  });

  it("membaca rentang tanggal sebagai hari di rumah sakit", async () => {
    siapkan(0, () => "Lunas");
    await cari({ dari: "2026-12-01", sampai: "2026-12-01" });
    const [saringan] = vi.mocked(cariIdKunjungan).mock.calls[0];
    expect(saringan.sampai!.getTime() - saringan.dari!.getTime()).toBe(86_400_000 - 1);
  });
});

describe("ringkas", () => {
  it("menghitung semua yang cocok dan mengurutkan sisa terbesar", async () => {
    siapkan(6, (ke) => (ke === 6 ? "Lunas" : "Belum Lunas"));
    const hasil = await cariTagihanService.ringkas(RingkasanTagihanQuery.parse({ terbesar: 2 }));
    expect(hasil).toMatchObject({
      semua: { jumlah: 6, total: 21, sisa: 15 },
      perStatus: { "belum-lunas": { jumlah: 5, sisa: 15 }, lunas: { jumlah: 1, total: 6 } },
      terpotong: false,
    });
    expect(hasil.terbesar.map((b) => b.sisa)).toEqual([5, 4]);
  });

  it("mengaku terpotong bila kunjungannya lebih banyak dari batas", async () => {
    siapkan(MAKS_RINGKASAN + 1, () => "Belum Lunas");
    const hasil = await cariTagihanService.ringkas(RingkasanTagihanQuery.parse({}));
    expect([hasil.terpotong, hasil.semua.jumlah]).toEqual([true, MAKS_RINGKASAN]);
  });
});

describe("saringan", () => {
  it.each([
    [{ q: "a" }],
    [{ status: "void" }],
    [{ dari: "2026-12-10", sampai: "2026-12-01" }],
    [{ kunjunganId: "bukan-uuid" }],
    [{ limit: 500 }],
  ])("menolak %o", (query) => {
    expect(CariTagihanQuery.safeParse(query).success).toBe(false);
  });
});
