import { describe, expect, it } from "vitest";
import { pilihTetangga, type Kotak } from "./tetangga";

const kotak = (kolom: number, baris: number, geser = 0): Kotak => ({ left: kolom * 200, right: kolom * 200 + 180, top: baris * 30 + geser, bottom: baris * 30 + 28 + geser });

describe("pilih tetangga", () => {
  const calon = [kotak(0, 0), kotak(0, 2), kotak(1, 0, 6), kotak(1, 1, 6), kotak(1, 2, 6), kotak(2, 1)];
  const asal = kotak(0, 1);

  it("mengikuti letak di layar", () => {
    expect(pilihTetangga(asal, calon, "atas")).toBe(0);
    expect(pilihTetangga(asal, calon, "bawah")).toBe(1);
    expect(pilihTetangga(asal, calon, "kanan")).toBe(3);
    expect(pilihTetangga(kotak(2, 1), [asal, ...calon.slice(2, 5)], "kiri")).toBe(2);
  });

  it("mengutamakan yang sejajar walaupun ada yang lebih dekat secara miring", () => {
    expect(pilihTetangga(asal, [kotak(1, 2), kotak(2, 1)], "kanan")).toBe(1);
    expect(pilihTetangga(asal, [kotak(2, 1), kotak(1, 2)], "kanan")).toBe(0);
  });

  it("memakai yang terdekat bila tidak ada yang sejajar ke samping, dan diam bila ke atas atau ke bawah", () => {
    expect(pilihTetangga(kotak(0, 9), [kotak(1, 0), kotak(1, 3)], "kanan")).toBe(1);
    expect(pilihTetangga(kotak(0, 9), [kotak(1, 10)], "bawah")).toBe(-1);
    expect(pilihTetangga(asal, [], "kanan")).toBe(-1);
  });
});
