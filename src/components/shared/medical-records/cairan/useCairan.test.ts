import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatatCairanInput } from "@/lib/schemas/intakeOutput/intakeOutput";
import { simpanCairan } from "./useCairan";

const catatCairan = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/intakeOutput/intakeOutput", () => ({ catatCairan, getIntakeOutput: vi.fn(), setIOTarget: vi.fn(), setIwlManual: vi.fn() }));

const isi: CatatCairanInput = { isi: [{ tipe: "output", kategori: "Urine", volume: 300 }] };
const idTerkirim = () => catatCairan.mock.calls.map(([, , id]) => id as string);

describe("menyimpan cairan", () => {
  beforeEach(() => catatCairan.mockReset());

  it("kiriman ulang dari draf yang jamnya sudah ditulis tetap satu permintaan", async () => {
    catatCairan.mockRejectedValueOnce(new Error("jaringan putus")).mockResolvedValue([]);
    await expect(simpanCairan("a", isi, "2027-01-02T10:00")).rejects.toThrow();
    await simpanCairan("a", { ...isi, waktu: "2027-01-02T10:00" }, "2027-01-02T10:00");
    expect(new Set(idTerkirim()).size).toBe(1);
  });

  it("volume yang sama di jam lain adalah permintaan baru", async () => {
    catatCairan.mockRejectedValueOnce(new Error("jaringan putus")).mockResolvedValue([]);
    await expect(simpanCairan("b", isi, "2027-01-02T10:00")).rejects.toThrow();
    await simpanCairan("b", isi, "2027-01-02T11:00");
    expect(new Set(idTerkirim()).size).toBe(2);
  });
});
