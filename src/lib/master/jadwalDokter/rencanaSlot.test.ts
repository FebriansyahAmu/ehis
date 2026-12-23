import { describe, expect, it } from "vitest";
import { rencanaSlot } from "./rencanaSlot";

const slot = (hari: number, jamMulai: string, jamSelesai: string) => ({ hari, jamMulai, jamSelesai });
const PAGI = { id: "pagi", ...slot(1, "08:00", "12:00") };
const SORE = { id: "sore", ...slot(1, "14:00", "16:00") };

describe("rencanaSlot", () => {
  it("jam yang berubah di hari yang sama tetap memakai sesi yang sama", () => {
    const diubah = { ...PAGI, jamMulai: "09:00" };
    expect(rencanaSlot([PAGI, SORE], [], [diubah, SORE])).toEqual({ hapus: [], simpan: [diubah, SORE], tambah: [] });
  });

  it("sesi yang pindah hari menjadi sesi baru supaya antrean lama tetap di harinya", () => {
    const pindah = { ...PAGI, hari: 2 };
    expect(rencanaSlot([PAGI], [], [pindah])).toEqual({ hapus: ["pagi"], simpan: [], tambah: [pindah] });
  });

  it("sesi terhapus yang ditambahkan lagi dipulihkan supaya kuota terpakainya ikut", () => {
    const lagi = slot(1, "08:00", "13:00");
    expect(rencanaSlot([SORE], [PAGI], [SORE, lagi])).toEqual({
      hapus: [],
      simpan: [SORE, { ...lagi, id: "pagi" }],
      tambah: [],
    });
  });

  it("satu sesi terhapus hanya dipulihkan sekali, dan tidak untuk jam yang tidak beririsan", () => {
    const [awal, akhir, malam] = [slot(1, "08:00", "10:00"), slot(1, "10:00", "12:00"), slot(1, "19:00", "21:00")];
    expect(rencanaSlot([], [PAGI], [awal, akhir, malam])).toEqual({
      hapus: [],
      simpan: [{ ...awal, id: "pagi" }],
      tambah: [akhir, malam],
    });
  });
});
