import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import { shiftService } from "./shiftService";

const shiftDal = vi.hoisted(() => ({
  create: vi.fn(),
  findById: vi.fn(),
  kunci: vi.fn(),
  kunciPenerima: vi.fn(),
  listOpen: vi.fn(),
  listRecentClosed: vi.fn(),
  findActiveByAuthor: vi.fn(),
  findOpenByCounter: vi.fn(),
  closeGuarded: vi.fn(),
  listKasirUsers: vi.fn(),
}));
const setoranDal = vi.hoisted(() => ({ create: vi.fn(), findByShift: vi.fn(), listByShiftIds: vi.fn() }));
const aggregatePaymentByShifts = vi.hoisted(() => vi.fn());

vi.mock("@/lib/dal/billing/shiftDal", () => shiftDal);
vi.mock("@/lib/dal/billing/setoranDal", () => setoranDal);
vi.mock("@/lib/dal/billing/billingCounterDal", () => ({ nextSeq: vi.fn(async () => 7) }));
vi.mock("@/lib/dal/billing/billingReadDal", () => ({ aggregatePaymentByShifts }));
vi.mock("@/lib/services/actorName", () => ({ namaTampilPegawai: () => "Kasir Uji", resolveActorNama: async () => "Kasir Uji" }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));

const actor = { userId: "u1", pegawaiId: "p1" } as Actor;
const kembar = Object.assign(new Error("unik"), { code: "P2002" });
const buka = { counter: "Kasir-1", kasirPegawaiId: "p1", bukaSaldoAwal: 200_000 } as const;
const bayar = (metode: string, masuk: number, refund = 0) => ({ shiftId: "s1", metode, masuk, refund, trx: 1 });

beforeEach(() => {
  vi.clearAllMocks();
  shiftDal.listOpen.mockResolvedValue([]);
  shiftDal.listRecentClosed.mockResolvedValue([]);
  shiftDal.findActiveByAuthor.mockResolvedValue(null);
  shiftDal.findOpenByCounter.mockResolvedValue(null);
  shiftDal.listKasirUsers.mockResolvedValue([{ pegawaiId: "p1", pegawai: {} }]);
  shiftDal.create.mockResolvedValue({});
  shiftDal.findById.mockResolvedValue({ id: "s1", status: "Open", bukaSaldoAwal: 200_000 });
  shiftDal.kunci.mockResolvedValue({ status: "Open", authorUserId: "u1" });
  setoranDal.listByShiftIds.mockResolvedValue([]);
  setoranDal.findByShift.mockResolvedValue(null);
  aggregatePaymentByShifts.mockResolvedValue([]);
});

describe("openShift", () => {
  it("menyebut shift yang lebih dulu terbuka saat dua permintaan tiba bersamaan", async () => {
    shiftDal.create.mockRejectedValue(kembar);
    shiftDal.findActiveByAuthor.mockResolvedValueOnce(null).mockResolvedValueOnce({ counter: "Kasir-2" });
    await expect(shiftService.openShift(buka, actor)).rejects.toThrow("Shift Anda di Kasir-2 masih terbuka");
  });

  it("menyebut kasir yang lebih dulu memakai counter yang sama", async () => {
    shiftDal.create.mockRejectedValue(kembar);
    shiftDal.findOpenByCounter.mockResolvedValueOnce(null).mockResolvedValueOnce({ kasirNama: "Sari" });
    await expect(shiftService.openShift(buka, actor)).rejects.toThrow("sedang dipakai Sari");
  });

  it("meneruskan galat lain apa adanya", async () => {
    shiftDal.create.mockRejectedValue(new Error("putus"));
    await expect(shiftService.openShift(buka, actor)).rejects.toThrow("putus");
    expect(shiftDal.findActiveByAuthor).toHaveBeenCalledTimes(1);
  });
});

describe("closeShift", () => {
  it("tidak mengurangi uang di laci dengan refund lewat transfer", async () => {
    aggregatePaymentByShifts.mockResolvedValue([bayar("Tunai", 500_000, 50_000), bayar("Transfer", 0, 100_000)]);
    await shiftService.closeShift("s1", { tutupSaldoAkhir: 650_000 }, actor);
    expect(shiftDal.closeGuarded).toHaveBeenCalledWith(
      "s1",
      expect.objectContaining({ selisih: 0, totalRefund: 150_000, totalRefundTunai: 50_000 }),
      expect.anything(),
    );
  });

  it("menolak selisih tanpa catatan, menerima yang dijelaskan", async () => {
    await expect(shiftService.closeShift("s1", { tutupSaldoAkhir: 190_000 }, actor)).rejects.toThrow("kurang Rp10.000");
    expect(shiftDal.closeGuarded).not.toHaveBeenCalled();
    await shiftService.closeShift("s1", { tutupSaldoAkhir: 190_000, tutupCatatan: "salah kembalian" }, actor);
    expect(shiftDal.closeGuarded).toHaveBeenCalledWith("s1", expect.objectContaining({ selisih: -10_000 }), expect.anything());
  });

  it("menolak shift yang sudah tertutup", async () => {
    shiftDal.kunci.mockResolvedValue({ status: "Closed", authorUserId: "u1" });
    await expect(shiftService.closeShift("s1", { tutupSaldoAkhir: 200_000 }, actor)).rejects.toThrow("sudah ditutup");
  });

  it("menolak petugas yang bukan pemilik shift", async () => {
    const lain = { ...actor, userId: "u2" };
    await expect(shiftService.closeShift("s1", { tutupSaldoAkhir: 200_000 }, lain)).rejects.toThrow("bukan milik Anda");
    expect(shiftDal.closeGuarded).not.toHaveBeenCalled();
  });
});

describe("recordSetoran", () => {
  it("memberi tahu bila shift baru saja disetorkan dari tempat lain", async () => {
    shiftDal.findById.mockResolvedValue({ id: "s1", status: "Closed" });
    setoranDal.create.mockRejectedValue(kembar);
    await expect(shiftService.recordSetoran("s1", { nominal: 100_000, penerima: "Bendahara" }, actor)).rejects.toThrow("baru saja disetorkan");
  });
});
