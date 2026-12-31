import { expect, it } from "vitest";
import { akhirRawat } from "./akhirRawat";

const jam = (n: number) => new Date(Date.UTC(2026, 11, 31, n));

it("pasien dirawat sampai bednya dilepas, tetapi tidak lebih awal dari jam selesainya", () => {
  expect(akhirRawat(jam(3), jam(9))).toEqual(jam(9));
  expect(akhirRawat(jam(3), jam(1))).toEqual(jam(3));
  expect(akhirRawat(jam(3), undefined)).toEqual(jam(3));
  expect(akhirRawat(null, jam(9))).toBeNull();
});
