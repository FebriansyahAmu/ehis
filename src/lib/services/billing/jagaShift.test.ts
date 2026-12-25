import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { Tx } from "@/lib/db/prisma";
import { pastikanKwitansiBisaBatal, pastikanShiftBerjalan } from "./jagaShift";

const shiftDal = vi.hoisted(() => ({ kunci: vi.fn(), kunciPenerima: vi.fn() }));

vi.mock("@/lib/dal/billing/shiftDal", () => shiftDal);

const tx = {} as Tx;
const actor = { userId: "u1" } as Actor;
const pembayaran = { id: "p1", nominal: 100_000 };
const refund = { id: "p2", nominal: -100_000 };

beforeEach(() => vi.clearAllMocks());

describe("pastikanKwitansiBisaBatal", () => {
  it("menolak kwitansi dari shift yang sudah ditutup dan mengarahkan ke Refund", async () => {
    shiftDal.kunciPenerima.mockResolvedValue("Closed");
    await expect(pastikanKwitansiBisaBatal(pembayaran, tx)).rejects.toThrow("lewat Refund");
  });

  it("tidak mengarahkan kwitansi refund ke Refund lagi", async () => {
    shiftDal.kunciPenerima.mockResolvedValue("Closed");
    await expect(pastikanKwitansiBisaBatal(refund, tx)).rejects.toThrow("lewat Terima Pembayaran");
  });

  it("membolehkan kwitansi dari shift berjalan dan kwitansi lama tanpa shift", async () => {
    shiftDal.kunciPenerima.mockResolvedValueOnce("Open").mockResolvedValueOnce(null);
    await expect(pastikanKwitansiBisaBatal(pembayaran, tx)).resolves.toBeUndefined();
    await expect(pastikanKwitansiBisaBatal(refund, tx)).resolves.toBeUndefined();
  });
});

describe("pastikanShiftBerjalan", () => {
  it("menolak shift orang lain dan shift yang sudah ditutup", async () => {
    shiftDal.kunci.mockResolvedValueOnce({ status: "Open", authorUserId: "u2" }).mockResolvedValueOnce({ status: "Closed", authorUserId: "u1" });
    await expect(pastikanShiftBerjalan("s1", actor, tx)).rejects.toThrow("bukan milik Anda");
    await expect(pastikanShiftBerjalan("s1", actor, tx)).rejects.toThrow("sudah ditutup");
  });
});
