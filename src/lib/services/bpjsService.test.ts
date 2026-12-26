import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/prisma", () => ({ transaction: (fn: (tx: object) => unknown) => fn({}) }));
vi.mock("@/lib/dal/bpjsDal", () => ({}));

import { fixedClock } from "@/lib/core/clock";
import { makeBpjsService } from "./bpjsService";

type Args = Parameters<ReturnType<typeof makeBpjsService>["issueSep"]>[0];
type Dal = NonNullable<NonNullable<Parameters<typeof makeBpjsService>[0]>["dal"]>;

const terbitkan = (waktuDaftar: string, jamServer: string) => {
  const createSep = vi.fn(async (data: { noSep: string; tglSep: Date }) => data);
  const dal = { nextNoSepSeq: async () => 7, createSep } as unknown as Dal;
  const layanan = makeBpjsService({ dal, clock: fixedClock(new Date(jamServer)) });
  const args = {
    kunjunganId: "k1",
    noKartu: "0001234567890",
    tglSep: new Date(waktuDaftar),
    diagAwal: "A09",
    noTelp: "0812",
    rujukan: { asalRujukan: "2" },
    input: { ppkPelayanan: "0301R001", jnsPelayanan: "RawatJalan" },
  } as unknown as Args;
  return layanan.issueSep(args).then((hasil) => ({ hasil, data: createSep.mock.calls[0]?.[0] }));
};

describe("tanggal SEP", () => {
  it("pasien yang didaftarkan sesudah tengah malam mendapat tanggal hari itu, bukan kemarin", async () => {
    const { hasil, data } = await terbitkan("2026-12-25T18:10:00Z", "2026-12-25T18:12:00Z");
    expect(hasil.ok).toBe(true);
    expect(data?.tglSep.toISOString()).toBe("2026-12-26T00:00:00.000Z");
    expect(data?.noSep).toBe("0301R001261226V000007");
  });

  it("SEP rawat jalan tetap ditolak di hari berikutnya", async () => {
    const { hasil, data } = await terbitkan("2026-12-25T10:00:00Z", "2026-12-25T18:00:00Z");
    expect(hasil.ok).toBe(false);
    expect(data).toBeUndefined();
  });
});
