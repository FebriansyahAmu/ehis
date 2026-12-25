import { describe, expect, it } from "vitest";
import type { CpptRiwayatDTO } from "@/lib/schemas/cppt/cppt";
import { susunPerubahan } from "./riwayatCppt";

const riwayat = (versi: number, isi: CpptRiwayatDTO["isi"]): CpptRiwayatDTO => ({
  versi, isi, diubahOleh: "dr. Budi", diubahPada: "25 Desember 2026, 10:00",
});

describe("susunPerubahan", () => {
  it("tiap perubahan dibandingkan dengan isi sesudahnya, yang terakhir dengan isi sekarang", () => {
    const perubahan = susunPerubahan(
      [
        riwayat(2, { jenisCatatan: "SOAP", subjektif: "Nyeri", planning: "5 hari" }),
        riwayat(0, { jenisCatatan: "SOAP", subjektif: "Nyeri", planning: "3 hari" }),
      ],
      { jenisCatatan: "SOAP", planning: "5 hari" },
    );
    expect(perubahan.map((p) => p.bagian)).toEqual([
      [{ label: "Subjektif", sebelum: "Nyeri", sesudah: "" }],
      [{ label: "Planning", sebelum: "3 hari", sesudah: "5 hari" }],
    ]);
  });

  it("memakai nama bagian SBAR untuk catatan SBAR", () => {
    const [{ bagian }] = susunPerubahan([riwayat(0, { jenisCatatan: "SBAR", objektif: "a" })], { jenisCatatan: "SBAR", objektif: "b" });
    expect(bagian[0].label).toBe("Background · Latar");
  });
});
