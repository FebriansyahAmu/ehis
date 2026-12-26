import { beforeEach, describe, expect, it, vi } from "vitest";

const palsu = vi.hoisted(() => ({ kunciBatch: vi.fn(), gerak: vi.fn(), idTempat: vi.fn() }));
vi.mock("@/lib/dal/inventory/batchStokDal", () => ({ kunciBatch: palsu.kunciBatch }));
vi.mock("./keluarObatService", () => ({ idTempat: palsu.idTempat }));
vi.mock("./movementService", () => ({ movementService: { postMovement: palsu.gerak } }));

import type { Tx } from "@/lib/db/prisma";
import { makeKeluarBmhpService } from "./keluarBmhpService";

const layanan = makeKeluarBmhpService({ clock: { now: () => new Date("2026-12-26T02:00:00Z") } });
const RUJUKAN = { refType: "BMHP_DISPENSE", refId: "o-1", petugas: "Apt. Lia", actorId: "u-1" };
const kateter = (jumlah: number, bmhpId: string | null = "b-1") => ({ bmhpId, nama: "Kateter Foley", satuan: "pcs", jumlah });
const keluarkan = (...barang: ReturnType<typeof kateter>[]) => layanan.keluarkan({ kode: "DEPO" }, barang, RUJUKAN, {} as Tx);
const bergerak = () => palsu.gerak.mock.calls.map(([g]) => [g.batchNo, g.qty]);

beforeEach(() => {
  vi.resetAllMocks();
  palsu.idTempat.mockResolvedValue("depo-1");
  palsu.kunciBatch.mockResolvedValue([
    { id: "1", batchNo: "LAMA", kedaluwarsa: "2026-12-25", jumlah: 5 },
    { id: "2", batchNo: "DEKAT", kedaluwarsa: "2027-01-31", jumlah: 2 },
    { id: "3", batchNo: "JAUH", kedaluwarsa: "2028-01-31", jumlah: 5 },
  ]);
});

describe("BMHP keluar", () => {
  it("batch kedaluwarsa dilewati, lalu yang paling dekat tanggalnya lebih dulu", async () => {
    await expect(keluarkan(kateter(3))).resolves.toEqual([]);
    expect(bergerak()).toEqual([["DEKAT", 2], ["JAUH", 1]]);
  });

  it("menyebut yang stoknya kurang tanpa menahan penyerahan", async () => {
    await expect(keluarkan(kateter(9))).resolves.toEqual([{ nama: "Kateter Foley", satuan: "pcs", kurang: 2 }]);
    expect(bergerak()).toEqual([["DEKAT", 2], ["JAUH", 5]]);
  });

  it("barang di luar katalog atau depo yang tidak dikenal hanya dilaporkan kurang", async () => {
    await expect(keluarkan(kateter(1, null))).resolves.toHaveLength(1);
    palsu.idTempat.mockResolvedValue(null);
    await expect(keluarkan(kateter(1))).resolves.toHaveLength(1);
    expect(palsu.gerak).not.toHaveBeenCalled();
  });
});
