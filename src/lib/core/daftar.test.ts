import { describe, expect, it } from "vitest";
import { gantiSatu, setAnggota, terbaru } from "./daftar";

const DAFTAR = [
  { id: "a", versi: 1 },
  { id: "b", versi: 2 },
];

describe("daftar", () => {
  it("menambah dan melepas anggota tidak bergantung pada keadaan sebelumnya", () => {
    expect(setAnggota(["a", "b"], "b", true)).toEqual(["a", "b"]);
    expect(setAnggota(["a", "b"], "b", false)).toEqual(["a"]);
    expect(setAnggota(["a"], "b", false)).toEqual(["a"]);
  });

  it("mengganti satu isi dan mengambil isi terbaru", () => {
    expect(gantiSatu(DAFTAR, "b", { versi: 3 })).toEqual([DAFTAR[0], { id: "b", versi: 3 }]);
    expect(terbaru(DAFTAR, { id: "b", versi: 0 })).toBe(DAFTAR[1]);
    expect(terbaru(DAFTAR, { id: "c", versi: 0 })).toEqual({ id: "c", versi: 0 });
  });
});
