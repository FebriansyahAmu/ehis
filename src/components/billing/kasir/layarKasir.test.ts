import { describe, expect, it } from "vitest";
import { tautanBayar } from "./layarKasir";

describe("tautanBayar", () => {
  it.each([
    ["", null],
    ["tab=quick", null],
    ["invoice=k-1", { id: "k-1", mode: "bayar" }],
    ["invoice=k-1&mode=refund", { id: "k-1", mode: "refund" }],
    ["invoice=k-1&mode=lain", { id: "k-1", mode: "bayar" }],
  ])("membaca %s", (alamat, tautan) => {
    expect(tautanBayar(new URLSearchParams(alamat))).toEqual(tautan);
  });
});
